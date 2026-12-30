import { useEffect } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuizProgress } from "@/hooks/use-progress";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useTTS } from "@/hooks/use-tts";
import { useSpeechRecognition } from "@/hooks/use-speech";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import { Volume2 } from "lucide-react";
import type { TranslationKey } from "@/lib/translations";

const CATEGORY_LABEL_KEYS: Record<string, TranslationKey> = {
  quant: "quiz.category.quant",
  reasoning: "quiz.category.reasoning",
  english: "quiz.category.english",
  "general-awareness": "quiz.category.generalAwareness",
  mix: "quiz.category.mix",
};

export default function QuizResultsPage() {
  const [, setLocation] = useLocation();
  const progress = useQuizProgress();
  const result = progress.attempts[progress.attempts.length - 1];
  const { language } = useLanguage();
  const t = useTranslation();
  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();

  const readResult = () => {
    if (!result) {
      speak(t("results.noneRead"), language);
      return;
    }

    speak(
      t("results.summary", {
        total: result.totalQuestions,
        correct: result.correct,
        wrong: result.wrong,
        skipped: result.skipped,
      }),
      language,
    );
  };

  useEffect(() => {
    for (const recognition of recognitionResults) {
      if (
        !consumeRecognitionResult(recognition.id) ||
        getVoiceNavigationPath(recognition.transcript) ||
        isGlobalVoiceCommand(recognition.transcript) ||
        isStopListeningCommand(recognition.transcript)
      ) {
        continue;
      }
      const command = recognition.transcript
        .toLowerCase()
        .trim()
        .replace(/[.,!?।]/g, "")
        .replace(/\s+/g, " ");
      if (command === "read result" || command === "नतीजा पढ़ो") {
        readResult();
      }
    }
  }, [
    consumeRecognitionResult,
    language,
    recognitionResults,
    speak,
    t,
    result,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{t("results.title")}</h1>
            {result && (
              <p className="text-muted-foreground">
                {t(CATEGORY_LABEL_KEYS[result.category])} ·{" "}
                {new Date(result.completedAt).toLocaleString(
                  language === "hindi" ? "hi-IN" : "en-US",
                )}
              </p>
            )}
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={readResult}
            aria-label={t("results.read")}
            data-testid="button-read-results"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        {result ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{t("results.score")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-primary">
                  {result.correct} / {result.totalQuestions}
                </p>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-3">
              <Card>
                <CardHeader>
                  <CardTitle>{t("results.correct")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-accent">
                    {result.correct}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>{t("results.wrong")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-destructive">
                    {result.wrong}
                  </p>
                </CardContent>
              </Card>
              <Card className="col-span-2">
                <CardHeader>
                  <CardTitle>{t("results.skipped")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{result.skipped}</p>
                </CardContent>
              </Card>
            </div>
          </>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">{t("results.none")}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            onClick={() => setLocation("/quiz")}
            data-testid="button-try-another-quiz"
          >
            {t("results.tryAnother")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setLocation("/")}
            data-testid="button-results-home"
          >
            {t("results.home")}
          </Button>
        </div>
      </main>
      <BottomNavigation currentPage="quiz" />
    </div>
  );
}
