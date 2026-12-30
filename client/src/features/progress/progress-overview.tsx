import { Button } from "@/components/ui/button";
import type { ProgressStats } from "@shared/schema";
import type { SpeakFn } from "@/hooks/use-tts";
import { Volume2 } from "lucide-react";
import { translate } from "@/lib/translations";

interface ProgressOverviewProps {
  stats: ProgressStats;
  currentLanguage: "english" | "hindi";
  onSpeak: SpeakFn;
}

export default function ProgressOverview({
  stats,
  currentLanguage,
  onSpeak,
}: ProgressOverviewProps) {
  const handleSpeakProgress = () => {
    const message = translate("home.progressSummary", currentLanguage, {
      attempted: stats.attempted,
      total: stats.totalQuestions,
      correct: stats.correct,
      accuracy: Math.round(stats.accuracy),
    });

    onSpeak(message, currentLanguage);
  };

  return (
    <section className="gyansetu-card" aria-labelledby="progress-heading">
      <div className="flex items-center justify-between mb-3">
        <h2 id="progress-heading" className="text-lg font-semibold">
          {translate("home.progressTitle", currentLanguage)}
        </h2>
        <Button
          size="sm"
          variant="secondary"
          onClick={handleSpeakProgress}
          aria-label={translate("home.progressRead", currentLanguage)}
          data-testid="button-speak-progress"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            {" "}
            {translate("home.progressAttempted", currentLanguage)}
          </span>
          <span
            className="text-lg font-bold text-primary"
            data-testid="progress-attempted"
          >
            {stats.attempted.toLocaleString()}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            {" "}
            {translate("home.progressCorrect", currentLanguage)}
          </span>
          <span
            className="text-lg font-bold text-accent"
            data-testid="progress-correct"
          >
            {stats.correct.toLocaleString()}
          </span>
        </div>

        <div>
          <div
            className="w-full bg-muted rounded-full h-3"
            role="progressbar"
            aria-valuenow={Math.round(stats.accuracy)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${translate("home.progressAccuracy", currentLanguage)} ${Math.round(stats.accuracy)}%`}
          >
            <div
              className="bg-gradient-to-r from-primary to-accent h-3 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(stats.accuracy, 100)}%` }}
              data-testid="progress-accuracy-bar"
            ></div>
          </div>
          <p
            className="text-sm text-muted-foreground text-center mt-2"
            data-testid="progress-accuracy-text"
          >
            {Math.round(stats.accuracy)}%{" "}
            {translate("home.progressAccuracy", currentLanguage)}
          </p>
        </div>
      </div>
    </section>
  );
}
