import { useState, useCallback, useRef } from "react";
import { notifyReadAloudState } from "@/lib/study-stats";
import {
  SPEECH_ENDED_EVENT,
  SPEECH_STARTED_EVENT,
} from "@/lib/voice-controller";

// Define the speak function type for consistent usage across components
export type SpeakFn = (text: string, language?: "english" | "hindi") => void;

export function useTTS() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speak = useCallback(
    (text: string, language: "english" | "hindi" = "english") => {
      if (!("speechSynthesis" in window)) {
        console.warn("Speech synthesis not supported in this browser");
        return;
      }

      // Stop any current speech
      if (currentUtteranceRef.current) {
        speechSynthesis.cancel();
      }
      window.dispatchEvent(new Event(SPEECH_STARTED_EVENT));

      let processedText = text;
      // Fix pronunciation of GyanSetu
      processedText = processedText.replace(/GyanSetu/gi, "Gyan Setu");

      const utterance = new SpeechSynthesisUtterance(processedText);

      // Set language and voice properties
      utterance.lang = language === "hindi" ? "hi-IN" : "en-US";
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      // Prefetch/Warm up speech engine
      if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
      }

      // Event handlers
      utterance.onstart = () => {
        if (currentUtteranceRef.current !== utterance) return;
        setIsSpeaking(true);
        notifyReadAloudState(true);
      };

      utterance.onend = () => {
        if (currentUtteranceRef.current !== utterance) return;
        setIsSpeaking(false);
        currentUtteranceRef.current = null;
        notifyReadAloudState(false);
        window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
      };

      utterance.onerror = (event) => {
        if (currentUtteranceRef.current !== utterance) return;
        console.error("Speech synthesis error:", event.error);
        setIsSpeaking(false);
        currentUtteranceRef.current = null;
        notifyReadAloudState(false);
        window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
      };

      currentUtteranceRef.current = utterance;
      speechSynthesis.speak(utterance);

      // Update audio announcements div for screen readers
      const announcementElement = document.getElementById(
        "current-announcement",
      );
      if (announcementElement) {
        announcementElement.textContent = text;
      }
    },
    [],
  );

  const stop = useCallback(() => {
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
      currentUtteranceRef.current = null;
      notifyReadAloudState(false);
      window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
    }
  }, []);

  const isSupported = "speechSynthesis" in window;

  return {
    speak: speak as SpeakFn,
    stop,
    isSpeaking,
    isSupported,
  };
}
