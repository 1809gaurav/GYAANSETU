import { useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { useTTS } from "@/hooks/use-tts";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { QUESTION_SUBJECTS, type QuizCategory } from "@/lib/question-bank";
import { getQuizCategoryVoiceCommand } from "@/lib/quiz-voice-commands";
import { voiceCommandProcessor } from "@/lib/voice-commands";
import {
  getVoiceNavigationPath,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import { Volume2 } from "lucide-react";

const CATEGORY_LABELS: Record<QuizCategory, string> = {
  quant: "Quant",
  reasoning: "Reasoning",
  english: "English",
  "general-awareness": "General Awareness",
  mix: "Mix",
};

export default function QuizSelectionPage() {
  const [, setLocation] = useLocation();
  const { language, setLanguage } = useLanguage();
  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const categories: QuizCategory[] = [...QUESTION_SUBJECTS, "mix"];

  const startQuiz = useCallback(
    (category: QuizCategory) => {
      speak(
        `Starting ${CATEGORY_LABELS[category]} quiz. 25 questions.`,
        language,
      );
      setLocation(`/quiz/${category}`);
    },
    [language, setLocation, speak],
  );

  useEffect(() => {
    for (const result of recognitionResults) {
      if (
        !consumeRecognitionResult(result.id) ||
        getVoiceNavigationPath(result.transcript) ||
        isStopListeningCommand(result.transcript)
      ) {
        continue;
      }

      const category = getQuizCategoryVoiceCommand(result.transcript);
      if (category) {
        startQuiz(category);
        continue;
      }

      const command = voiceCommandProcessor.processCommand(result.transcript, {
        currentLanguage: language,
      });
      if (command?.action === "set_language") {
        const nextLanguage = command.parameters?.language;
        if (nextLanguage === "english" || nextLanguage === "hindi") {
          setLanguage(nextLanguage);
          speak(
            nextLanguage === "english"
              ? "Language changed to English"
              : "भाषा हिंदी में बदली गई",
            nextLanguage,
          );
        }
      }
    }
  }, [
    consumeRecognitionResult,
    language,
    recognitionResults,
    setLanguage,
    speak,
    startQuiz,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Choose a Quiz</h1>
            <p className="text-muted-foreground">
              Choose a subject or Mix. Each attempt has 25 questions.
            </p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() =>
              speak(
                "Choose a quiz subject. Each attempt contains 25 questions.",
                language,
              )
            }
            aria-label="Read quiz choices aloud"
            data-testid="button-read-quiz-choices"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid auto-rows-fr gap-3 sm:grid-cols-2">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className="touch-target flex h-full min-h-32 w-full min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg bg-primary p-4 text-center text-[#1F2937] transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => startQuiz(category)}
              aria-label={`Start ${CATEGORY_LABELS[category]} quiz, 25 questions`}
              data-testid={`button-start-${category}-quiz`}
            >
              <span className="max-w-full break-words whitespace-normal text-lg font-semibold leading-tight">
                {CATEGORY_LABELS[category]}
              </span>
              <span className="text-sm font-medium">25 questions</span>
            </button>
          ))}
        </div>
      </main>
      <BottomNavigation currentPage="quiz" />
    </div>
  );
}
