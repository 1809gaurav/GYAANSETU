import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuizProgress } from "@/hooks/use-progress";
import { useLanguage } from "@/hooks/use-language";
import { useTTS } from "@/hooks/use-tts";
import { Volume2 } from "lucide-react";

const CATEGORY_LABELS: Record<string, string> = {
  quant: "Quant",
  reasoning: "Reasoning",
  english: "English",
  "general-awareness": "General Awareness",
  mix: "Mix",
};

export default function QuizResultsPage() {
  const [, setLocation] = useLocation();
  const progress = useQuizProgress();
  const result = progress.attempts[progress.attempts.length - 1];
  const { language } = useLanguage();
  const { speak } = useTTS();

  const readResult = () => {
    if (!result) {
      speak("You do not have a completed quiz yet.", language);
      return;
    }

    speak(
      `Quiz results. Score ${result.correct} out of ${result.totalQuestions}. ${result.correct} correct, ${result.wrong} wrong, ${result.skipped} skipped.`,
      language,
    );
  };

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Quiz Results</h1>
            {result && (
              <p className="text-muted-foreground">
                {CATEGORY_LABELS[result.category]} ·{" "}
                {new Date(result.completedAt).toLocaleString()}
              </p>
            )}
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={readResult}
            aria-label="Read quiz results aloud"
            data-testid="button-read-results"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        {result ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Score</CardTitle>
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
                  <CardTitle>Correct</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-accent">
                    {result.correct}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Wrong</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-destructive">
                    {result.wrong}
                  </p>
                </CardContent>
              </Card>
              <Card className="col-span-2">
                <CardHeader>
                  <CardTitle>Skipped</CardTitle>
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
              <p className="text-muted-foreground">No completed quiz yet.</p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            onClick={() => setLocation("/quiz")}
            data-testid="button-try-another-quiz"
          >
            Try Another Quiz
          </Button>
          <Button
            variant="secondary"
            onClick={() => setLocation("/")}
            data-testid="button-results-home"
          >
            Home
          </Button>
        </div>
      </main>
      <BottomNavigation currentPage="quiz" />
    </div>
  );
}
