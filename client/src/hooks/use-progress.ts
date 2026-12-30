import { useEffect, useState } from "react";
import {
  PROGRESS_UPDATED_EVENT,
  readQuizProgress,
  summarizeProgress,
} from "@/lib/quiz-progress";
import type { QuizProgress } from "@/lib/quiz-progress";

export function useQuizProgress() {
  const [progress, setProgress] = useState<QuizProgress>(() =>
    readQuizProgress(window.localStorage),
  );

  useEffect(() => {
    const updateProgress = () => {
      setProgress(readQuizProgress(window.localStorage));
    };

    window.addEventListener("storage", updateProgress);
    window.addEventListener(PROGRESS_UPDATED_EVENT, updateProgress);
    return () => {
      window.removeEventListener("storage", updateProgress);
      window.removeEventListener(PROGRESS_UPDATED_EVENT, updateProgress);
    };
  }, []);

  return progress;
}

export function useProgress() {
  return summarizeProgress(useQuizProgress());
}
