import { useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { useTranslation } from "@/hooks/use-language";
import { useTTS } from "@/hooks/use-tts";
import type { TranslationKey } from "@/lib/translations";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { QUESTION_SUBJECTS, type QuizCategory } from "@/lib/question-bank";
import { getQuizCategoryVoiceCommand } from "@/lib/quiz-voice-commands";
import { voiceCommandProcessor } from "@/lib/voice-commands";
import {
  isGlobalVoiceCommand,
  getVoiceNavigationPath,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import { Volume2 } from "lucide-react";

const CATEGORY_LABEL_KEYS: Record<QuizCategory, TranslationKey> = {
  quant: "quiz.category.quant",
  reasoning: "quiz.category.reasoning",
  english: "quiz.category.english",
  "general-awareness": "quiz.category.generalAwareness",
  mix: "quiz.category.mix",
};

export default function QuizSelectionPage() {
  const [, setLocation] = useLocation();
  const { language, setLanguage } = useLanguage();
  const t = useTranslation();
  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const categories: QuizCategory[] = [...QUESTION_SUBJECTS, "mix"];

  const startQuiz = useCallback(
    (category: QuizCategory) => {
      speak(
        t("quiz.starting", {
          subject: t(CATEGORY_LABEL_KEYS[category]),
          count: 25,
        }),
        language,
      );
      setLocation(`/quiz/${category}`);
    },
    [language, setLocation, speak, t],
  );

  useEffect(() => {
    for (const result of recognitionResults) {
      if (
        !consumeRecognitionResult(result.id) ||
        getVoiceNavigationPath(result.transcript) ||
        isGlobalVoiceCommand(result.transcript) ||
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
            t("common.languageChanged", {
              language:
                nextLanguage === "english"
                  ? t("home.english")
                  : t("home.hindi"),
            }),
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
    t,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{t("quiz.chooseTitle")}</h1>
            <p className="text-muted-foreground">
              {t("quiz.chooseDescription")}
            </p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => speak(t("quiz.chooseDescription"), language)}
            aria-label={t("quiz.readChoices")}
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
              aria-label={t("quiz.starting", {
                subject: t(CATEGORY_LABEL_KEYS[category]),
                count: 25,
              })}
              data-testid={`button-start-${category}-quiz`}
            >
              <span className="max-w-full break-words whitespace-normal text-lg font-semibold leading-tight">
                {t(CATEGORY_LABEL_KEYS[category])}
              </span>
              <span className="text-sm font-medium">
                {t("quiz.questions", { count: 25 })}
              </span>
            </button>
          ))}
        </div>
      </main>
      <BottomNavigation currentPage="quiz" />
    </div>
  );
}
