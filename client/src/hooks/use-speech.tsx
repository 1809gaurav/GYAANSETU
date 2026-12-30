import { useState, useCallback, useRef, useEffect } from "react";
import type { RecognitionResult } from "@/lib/voice-results";

type SpeechRecognitionOptions = {
  enableGlobalShortcuts?: boolean;
};

export function useSpeechRecognition(
  language: "english" | "hindi",
  { enableGlobalShortcuts = true }: SpeechRecognitionOptions = {},
) {
  const [isListening, setIsListening] = useState(false);
  const [recognitionResult, setRecognitionResult] =
    useState<RecognitionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const resultIdRef = useRef(0);

  // Check if speech recognition is supported
  const isSupported =
    "webkitSpeechRecognition" in window || "SpeechRecognition" in window;

  // Initialize speech recognition
  useEffect(() => {
    if (!isSupported) return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.continuous = true;
    recognition.interimResults = false; // Disable interim results for better accuracy on final phrases
    recognition.lang = language === "hindi" ? "hi-IN" : "en-IN";
    recognition.maxAlternatives = 3; // Increase alternatives for better fuzzy matching

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const results = event.results;
      const lastResult = results[results.length - 1];

      // Use the highest confidence alternative
      const transcript = lastResult[0].transcript.trim().toLowerCase();
      setRecognitionResult({
        id: ++resultIdRef.current,
        transcript,
      });
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("Speech recognition error:", event.error);
      setError(event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognition) {
        recognition.abort();
      }
    };
  }, [isSupported, language]);

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) {
      setError("Speech recognition not supported");
      return;
    }

    try {
      setError(null);
      recognitionRef.current.start();

      // Auto-stop after 10 seconds
      timeoutRef.current = setTimeout(() => {
        stopListening();
      }, 10000);
    } catch (err) {
      console.error("Error starting speech recognition:", err);
      setError("Failed to start speech recognition");
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    setIsListening(false);
  }, []);

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!enableGlobalShortcuts) return;

    let lastVolumeUpTime = 0;
    let volumeUpTimer: NodeJS.Timeout | null = null;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Browsers often block volume keys or remap them.
      // We will listen for as many common volume-up mappings as possible.
      const isVolumeUp =
        event.key === "ArrowUp" ||
        event.key === "VolumeUp" ||
        event.key === "AudioVolumeUp" ||
        event.keyCode === 175 ||
        event.key === "Up";

      if (isVolumeUp) {
        const currentTime = Date.now();

        // Always allow double-tap as a fallback for both ArrowUp and VolumeUp
        if (currentTime - lastVolumeUpTime < 500) {
          if (!isListening) {
            startListening();
            const feedback = new SpeechSynthesisUtterance(
              "Listening mode activated",
            );
            feedback.text = feedback.text.replace(/GyanSetu/gi, "Gyan Setu");
            window.speechSynthesis.speak(feedback);
          }
        }
        lastVolumeUpTime = currentTime;

        // Also handle Long Press for VolumeUp keys specifically
        if (event.key !== "ArrowUp" && !volumeUpTimer && !isListening) {
          volumeUpTimer = setTimeout(() => {
            startListening();
            const feedback = new SpeechSynthesisUtterance(
              "Listening mode activated",
            );
            feedback.text = feedback.text.replace(/GyanSetu/gi, "Gyan Setu");
            window.speechSynthesis.speak(feedback);
            volumeUpTimer = null;
          }, 600); // Shorter duration for better responsiveness
        }
      }
    };

    const handleKeyUp = () => {
      if (volumeUpTimer) {
        clearTimeout(volumeUpTimer);
        volumeUpTimer = null;
      }
    };

    // Use both capturing and bubbling phases to ensure we catch the event
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    // Some mobile browsers might only fire these on specific elements
    document.addEventListener("keydown", handleKeyDown, true);

    // Screen double tap listener
    let lastTapTime = 0;
    const handleTouchStart = (event: TouchEvent) => {
      const currentTime = Date.now();
      if (currentTime - lastTapTime < 300) {
        // 300ms for double tap
        if (!isListening) {
          event.preventDefault(); // Prevent zoom on double tap

          // Request Fullscreen to hide address bar
          const docEl = document.documentElement;
          if (docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(() => {});
          } else if (docEl.webkitRequestFullscreen) {
            docEl.webkitRequestFullscreen();
          } else if (docEl.msRequestFullscreen) {
            docEl.msRequestFullscreen();
          }

          startListening();
          const feedback = new SpeechSynthesisUtterance(
            "Listening mode activated",
          );
          feedback.text = feedback.text.replace(/GyanSetu/gi, "Gyan Setu");
          window.speechSynthesis.speak(feedback);
        }
      }
      lastTapTime = currentTime;
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: false });

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("touchstart", handleTouchStart);
      if (volumeUpTimer) clearTimeout(volumeUpTimer);
    };
  }, [enableGlobalShortcuts, isListening, startListening]);

  return {
    isListening,
    recognitionResult,
    error,
    startListening,
    stopListening,
    isSupported,
  };
}
