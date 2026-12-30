import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { notifyReadAloudState } from "@/lib/study-stats";
import { ReadAloudQueue } from "@/lib/read-aloud";
import { translate } from "@/lib/translations";
import {
  SPEECH_ENDED_EVENT,
  SPEECH_STARTED_EVENT,
  VOICE_LISTENING_ENDED_EVENT,
  VOICE_LISTENING_STARTED_EVENT,
} from "@/lib/voice-controller";

export type SpeakFn = (
  text: string,
  language?: "english" | "hindi",
  options?: { onStart?: () => void; rate?: number },
) => void;

type TextToSpeechContextValue = {
  speak: SpeakFn;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  repeatLast: () => void;
  setRate: (rate: number) => void;
  isSpeaking: boolean;
  isSupported: boolean;
};

const TextToSpeechContext = createContext<TextToSpeechContextValue | null>(
  null,
);

export function TextToSpeechProvider({ children }: { children: ReactNode }) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  const queueRef = useRef(new ReadAloudQueue());
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const languageRef = useRef<"english" | "hindi">("english");
  const onStartRef = useRef<(() => void) | null>(null);
  const startSentenceRef = useRef<(sentence: string) => void>(() => {});
  const lastSpeechRef = useRef<{
    text: string;
    language: "english" | "hindi";
  } | null>(null);
  const speechRateRef = useRef(1);
  const activeSpeechRateRef = useRef(1);
  const manuallyPausedRef = useRef(false);

  const startSentence = useCallback((sentence: string) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = languageRef.current === "hindi" ? "hi-IN" : "en-US";
    const preferredVoice = speechSynthesis
      .getVoices()
      .find((voice) =>
        languageRef.current === "hindi"
          ? voice.lang.toLowerCase().startsWith("hi")
          : voice.lang.toLowerCase().startsWith("en"),
      );
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.rate = activeSpeechRateRef.current;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    utterance.onstart = () => {
      if (currentUtteranceRef.current !== utterance) return;
      setIsSpeaking(true);
      notifyReadAloudState(true);
      const onStart = onStartRef.current;
      onStartRef.current = null;
      onStart?.();
    };

    utterance.onend = () => {
      if (currentUtteranceRef.current !== utterance) return;
      const nextSentence = queueRef.current.advance();
      if (nextSentence) {
        startSentenceRef.current(nextSentence);
        return;
      }

      currentUtteranceRef.current = null;
      setIsSpeaking(false);
      notifyReadAloudState(false);
      window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
    };

    utterance.onerror = (event) => {
      if (currentUtteranceRef.current !== utterance) return;
      console.error("Speech synthesis error:", event.error);
      queueRef.current.cancel();
      currentUtteranceRef.current = null;
      onStartRef.current = null;
      setIsSpeaking(false);
      notifyReadAloudState(false);
      window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
    };

    currentUtteranceRef.current = utterance;
    speechSynthesis.speak(utterance);
  }, []);
  startSentenceRef.current = startSentence;

  const stop = useCallback(() => {
    manuallyPausedRef.current = false;
    queueRef.current.cancel();
    onStartRef.current = null;
    if (isSupported) speechSynthesis.cancel();
    currentUtteranceRef.current = null;
    setIsSpeaking(false);
    notifyReadAloudState(false);
    window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
  }, [isSupported]);

  const pause = useCallback(() => {
    if (!queueRef.current.interrupt()) return;
    manuallyPausedRef.current = true;
    if (isSupported) speechSynthesis.cancel();
    currentUtteranceRef.current = null;
    setIsSpeaking(false);
    notifyReadAloudState(false);
    window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
  }, [isSupported]);

  const resume = useCallback(() => {
    manuallyPausedRef.current = false;
    const sentence = queueRef.current.resume();
    if (!sentence) return;
    window.dispatchEvent(new Event(SPEECH_STARTED_EVENT));
    startSentenceRef.current(sentence);
  }, []);

  const setRate = useCallback((rate: number) => {
    speechRateRef.current = Math.min(1.5, Math.max(0.7, rate));
    activeSpeechRateRef.current = speechRateRef.current;
    if (currentUtteranceRef.current) {
      currentUtteranceRef.current.rate = speechRateRef.current;
    }
  }, []);

  const repeatLast = useCallback(() => {
    const lastSpeech = lastSpeechRef.current;
    if (lastSpeech) speakRef.current(lastSpeech.text, lastSpeech.language);
  }, []);
  const speakRef = useRef<SpeakFn>(() => {});

  const speak = useCallback(
    (
      text: string,
      language: "english" | "hindi" = "english",
      options?: { onStart?: () => void; rate?: number },
    ) => {
      if (!isSupported) {
        console.warn("Speech synthesis not supported in this browser");
        return;
      }

      if (currentUtteranceRef.current) speechSynthesis.cancel();
      queueRef.current.cancel();
      currentUtteranceRef.current = null;
      setIsSpeaking(false);
      notifyReadAloudState(false);

      const firstSentence = queueRef.current.begin(
        text.replace(/GyanSetu/gi, "Gyan Setu"),
      );
      if (!firstSentence) return;

      manuallyPausedRef.current = false;
      languageRef.current = language;
      activeSpeechRateRef.current =
        options?.rate === undefined
          ? speechRateRef.current
          : Math.min(1.5, Math.max(0.7, options.rate));
      lastSpeechRef.current = { text, language };
      onStartRef.current = options?.onStart ?? null;
      window.dispatchEvent(new Event(SPEECH_STARTED_EVENT));
      startSentenceRef.current(firstSentence);

      const announcementElement = document.getElementById(
        "current-announcement",
      );
      if (announcementElement) {
        const voices = speechSynthesis.getVoices();
        const missingHindiVoice =
          language === "hindi" &&
          voices.length > 0 &&
          !voices.some((voice) => voice.lang.toLowerCase().startsWith("hi"));
        announcementElement.textContent = missingHindiVoice
          ? `${translate("voice.hindiUnavailable", "hindi")} ${text}`
          : text;
      }
    },
    [isSupported],
  );
  speakRef.current = speak;

  useEffect(() => {
    const interruptForListening = () => {
      if (manuallyPausedRef.current) return;
      if (!queueRef.current.interrupt()) return;
      if (isSupported) speechSynthesis.cancel();
      currentUtteranceRef.current = null;
      setIsSpeaking(false);
      notifyReadAloudState(false);
      window.dispatchEvent(new Event(SPEECH_ENDED_EVENT));
    };

    const resumeAfterListening = () => {
      if (manuallyPausedRef.current) return;
      const sentence = queueRef.current.resume();
      if (!sentence) return;
      window.dispatchEvent(new Event(SPEECH_STARTED_EVENT));
      startSentenceRef.current(sentence);
    };

    window.addEventListener(
      VOICE_LISTENING_STARTED_EVENT,
      interruptForListening,
    );
    window.addEventListener(VOICE_LISTENING_ENDED_EVENT, resumeAfterListening);
    return () => {
      window.removeEventListener(
        VOICE_LISTENING_STARTED_EVENT,
        interruptForListening,
      );
      window.removeEventListener(
        VOICE_LISTENING_ENDED_EVENT,
        resumeAfterListening,
      );
    };
  }, [isSupported]);

  useEffect(
    () => () => {
      queueRef.current.cancel();
      if (isSupported) speechSynthesis.cancel();
    },
    [isSupported],
  );

  return (
    <TextToSpeechContext.Provider
      value={{
        speak,
        stop,
        pause,
        resume,
        repeatLast,
        setRate,
        isSpeaking,
        isSupported,
      }}
    >
      {children}
    </TextToSpeechContext.Provider>
  );
}

export function useTTS(): TextToSpeechContextValue {
  const context = useContext(TextToSpeechContext);
  if (!context) {
    throw new Error("useTTS must be used within TextToSpeechProvider");
  }
  return context;
}
