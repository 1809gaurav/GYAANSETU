import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/hooks/use-language";
import { getListeningToggleAction } from "@/lib/voice-navigation";
import {
  isGlobalVoiceShortcutAllowed,
  isDuplicateMouseGestureAfterTouch,
  isPointerVoiceGestureAllowed,
  isVoiceShortcutKey,
  SPEECH_ENDED_EVENT,
  SPEECH_STARTED_EVENT,
  SpeechPauseGate,
  VOICE_LISTENING_ENDED_EVENT,
  VOICE_LISTENING_STARTED_EVENT,
  type VoiceShortcutTarget,
} from "@/lib/voice-controller";
import {
  appendRecognitionResults,
  RecognitionResultClaims,
  type RecognitionResult,
} from "@/lib/voice-results";

type SpeechRecognitionContextValue = {
  isListening: boolean;
  recognitionResults: readonly RecognitionResult[];
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  isSupported: boolean;
  consumeRecognitionResult: (
    resultId: number,
    consumer?: "page" | "navigation",
  ) => boolean;
  toggleListening: () => void;
};

const SpeechRecognitionContext =
  createContext<SpeechRecognitionContextValue | null>(null);

function getShortcutTarget(
  target: EventTarget | null,
): VoiceShortcutTarget | null {
  if (!(target instanceof Element)) return null;

  const element = target.closest<HTMLElement>(
    "input, textarea, select, [contenteditable='true'], [role='textbox'], button, a, [role='button']",
  );
  if (!element) return null;

  return {
    tagName: element.tagName,
    isContentEditable: element.isContentEditable,
    role: element.getAttribute("role"),
  };
}

export function SpeechRecognitionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const [isListening, setIsListening] = useState(false);
  const [recognitionResults, setRecognitionResults] = useState<
    readonly RecognitionResult[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const isSupported =
    typeof window !== "undefined" &&
    ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const listeningRequestedRef = useRef(false);
  const isListeningRef = useRef(false);
  const startPendingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const resultIdRef = useRef(0);
  const resultClaimsRef = useRef(new RecognitionResultClaims());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseGateRef = useRef(new SpeechPauseGate());

  const clearStopTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    const wasRequested = listeningRequestedRef.current;
    const shouldStopRecognition =
      isListeningRef.current || startPendingRef.current;
    listeningRequestedRef.current = false;
    startPendingRef.current = false;
    pauseGateRef.current.cancel();
    clearStopTimer();
    if (recognitionRef.current && shouldStopRecognition) {
      recognitionRef.current.stop();
    }
    isListeningRef.current = false;
    setIsListening(false);
    if (wasRequested) {
      window.dispatchEvent(new Event(VOICE_LISTENING_ENDED_EVENT));
    }
  }, [clearStopTimer]);

  const startRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (
      !recognition ||
      isListeningRef.current ||
      startPendingRef.current ||
      !listeningRequestedRef.current ||
      isSpeakingRef.current
    ) {
      return;
    }

    try {
      startPendingRef.current = true;
      recognition.start();
    } catch (startError) {
      startPendingRef.current = false;
      if (
        startError instanceof Error &&
        startError.name !== "InvalidStateError"
      ) {
        console.error("Error starting speech recognition:", startError);
        setError("Failed to start speech recognition");
      }
    }
  }, []);

  const armStopTimer = useCallback(() => {
    clearStopTimer();
    timeoutRef.current = setTimeout(stopListening, 10000);
  }, [clearStopTimer, stopListening]);

  const startListening = useCallback(() => {
    if (!isSupported) {
      setError("Speech recognition not supported");
      return;
    }
    if (listeningRequestedRef.current) return;

    listeningRequestedRef.current = true;
    setError(null);
    window.dispatchEvent(new Event(VOICE_LISTENING_STARTED_EVENT));
    if (
      isSpeakingRef.current ||
      ("speechSynthesis" in window && window.speechSynthesis.speaking)
    ) {
      clearStopTimer();
      pauseGateRef.current.requestResumeAfterSpeech();
      return;
    }
    armStopTimer();
    startRecognition();
  }, [armStopTimer, clearStopTimer, isSupported, startRecognition]);

  const toggleListening = useCallback(() => {
    if (getListeningToggleAction(listeningRequestedRef.current) === "stop") {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  const consumeRecognitionResult = useCallback(
    (resultId: number, consumer: "page" | "navigation" = "page") => {
      return resultClaimsRef.current.claim(resultId, consumer);
    },
    [],
  );

  useEffect(() => {
    if (!isSupported) return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = language === "hindi" ? "hi-IN" : "en-IN";
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      startPendingRef.current = false;
      if (!listeningRequestedRef.current || isSpeakingRef.current) {
        recognition.stop();
        return;
      }
      isListeningRef.current = true;
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (recognitionRef.current !== recognition || isSpeakingRef.current)
        return;

      const newResults: RecognitionResult[] = [];
      for (
        let index = event.resultIndex;
        index < event.results.length;
        index++
      ) {
        const result = event.results[index];
        if (!result?.isFinal) continue;

        const transcript = result[0]?.transcript.trim().toLowerCase();
        if (!transcript) continue;
        newResults.push({
          id: ++resultIdRef.current,
          transcript,
        });
      }
      if (newResults.length > 0) {
        setRecognitionResults((current) =>
          appendRecognitionResults(current, newResults),
        );
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (recognitionRef.current !== recognition) return;
      console.error("Speech recognition error:", event.error);
      setError(event.error);
      startPendingRef.current = false;
      isListeningRef.current = false;
      setIsListening(false);
      if (isSpeakingRef.current && listeningRequestedRef.current) {
        pauseGateRef.current.requestResumeAfterSpeech();
        return;
      }
      if (
        event.error === "no-speech" &&
        listeningRequestedRef.current &&
        !isSpeakingRef.current
      ) {
        window.setTimeout(startRecognition, 100);
        return;
      }
      listeningRequestedRef.current = false;
      pauseGateRef.current.cancel();
      clearStopTimer();
      window.dispatchEvent(new Event(VOICE_LISTENING_ENDED_EVENT));
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      startPendingRef.current = false;
      isListeningRef.current = false;
      setIsListening(false);
      if (listeningRequestedRef.current && !isSpeakingRef.current) {
        window.setTimeout(startRecognition, 100);
      }
    };

    if (listeningRequestedRef.current && !isSpeakingRef.current) {
      window.setTimeout(startRecognition, 0);
    }

    return () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        isListeningRef.current = false;
      }
      recognition.abort();
    };
  }, [clearStopTimer, isSupported, language, startRecognition]);

  useEffect(() => {
    const handleSpeechStarted = () => {
      isSpeakingRef.current = true;
      const shouldStop = pauseGateRef.current.pauseForSpeech(
        listeningRequestedRef.current,
      );
      if (!shouldStop) return;

      clearStopTimer();
      if (
        recognitionRef.current &&
        (isListeningRef.current || startPendingRef.current)
      ) {
        recognitionRef.current.stop();
      }
      startPendingRef.current = false;
      isListeningRef.current = false;
      setIsListening(false);
    };

    const handleSpeechEnded = () => {
      isSpeakingRef.current = false;
      if (!pauseGateRef.current.resumeAfterSpeech()) return;
      if (!listeningRequestedRef.current) return;
      armStopTimer();
      startRecognition();
    };

    window.addEventListener(SPEECH_STARTED_EVENT, handleSpeechStarted);
    window.addEventListener(SPEECH_ENDED_EVENT, handleSpeechEnded);
    return () => {
      window.removeEventListener(SPEECH_STARTED_EVENT, handleSpeechStarted);
      window.removeEventListener(SPEECH_ENDED_EVENT, handleSpeechEnded);
    };
  }, [armStopTimer, clearStopTimer, startRecognition]);

  useEffect(() => {
    let lastVolumeUpTime = 0;
    let volumeUpTimer: ReturnType<typeof setTimeout> | null = null;
    let lastTapTime = 0;
    let lastTouchToggleTime = Number.NEGATIVE_INFINITY;

    const isAllowed = (target: EventTarget | null, pointer: boolean) => {
      const descriptor = getShortcutTarget(target);
      const path = window.location.pathname;
      return pointer
        ? isPointerVoiceGestureAllowed(path, descriptor)
        : isGlobalVoiceShortcutAllowed(path, descriptor);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey)
        return;
      if (!isAllowed(event.target, false)) return;
      if (isVoiceShortcutKey(event.key)) {
        toggleListening();
        return;
      }

      const isVolumeUp =
        event.key === "ArrowUp" ||
        event.key === "VolumeUp" ||
        event.key === "AudioVolumeUp" ||
        event.keyCode === 175 ||
        event.key === "Up";
      if (!isVolumeUp) return;

      const now = Date.now();
      if (now - lastVolumeUpTime < 500) {
        toggleListening();
      }
      lastVolumeUpTime = now;

      if (event.key !== "ArrowUp" && !volumeUpTimer) {
        volumeUpTimer = setTimeout(() => {
          toggleListening();
          volumeUpTimer = null;
        }, 600);
      }
    };

    const handleKeyUp = () => {
      if (!volumeUpTimer) return;
      clearTimeout(volumeUpTimer);
      volumeUpTimer = null;
    };

    const handleDoubleClick = (event: MouseEvent) => {
      if (!isAllowed(event.target, true)) return;
      if (isDuplicateMouseGestureAfterTouch(lastTouchToggleTime, Date.now())) {
        return;
      }
      toggleListening();
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (!isAllowed(event.target, true)) {
        lastTapTime = 0;
        return;
      }
      const now = Date.now();
      if (now - lastTapTime < 300) {
        lastTouchToggleTime = now;
        toggleListening();
      }
      lastTapTime = now;
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("dblclick", handleDoubleClick);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("dblclick", handleDoubleClick);
      window.removeEventListener("touchstart", handleTouchStart);
      if (volumeUpTimer) clearTimeout(volumeUpTimer);
    };
  }, [toggleListening]);

  useEffect(
    () => () => {
      clearStopTimer();
      listeningRequestedRef.current = false;
      pauseGateRef.current.cancel();
      recognitionRef.current?.abort();
    },
    [clearStopTimer],
  );

  return (
    <SpeechRecognitionContext.Provider
      value={{
        isListening,
        recognitionResults,
        error,
        startListening,
        stopListening,
        isSupported,
        consumeRecognitionResult,
        toggleListening,
      }}
    >
      {children}
    </SpeechRecognitionContext.Provider>
  );
}

export function useSpeechRecognition(): SpeechRecognitionContextValue {
  const context = useContext(SpeechRecognitionContext);
  if (!context) {
    throw new Error(
      "useSpeechRecognition must be used within SpeechRecognitionProvider",
    );
  }
  return context;
}
