import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useProgress } from "@/hooks/use-progress";
import { useStudyStats } from "@/hooks/use-study-activity";
import { useTTS } from "@/hooks/use-tts";
import { useSpeechRecognition } from "@/hooks/use-speech";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import {
  ChartNoAxesCombined,
  ChartPie,
  Clock,
  Lightbulb,
  Play,
  Trophy,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import StudyActivityCalendar from "./study-activity-calendar";
import { formatStudyDuration } from "@/lib/study-stats";

export default function Analytics() {
  const { language } = useLanguage();
  const t = useTranslation();
  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const stats = useProgress();
  const study = useStudyStats();
  const formatDuration = (milliseconds: number) =>
    formatStudyDuration(milliseconds, language);

  const handleSpeakStats = () => {
    const quizMessage = t("stats.readSummary", {
      attemptCount: stats.attemptCount,
      attempted: stats.attempted,
      correct: stats.correct,
      wrong: stats.wrong,
      skipped: stats.skipped,
      accuracy: Math.round(stats.accuracy),
    });
    const studyMessage = study.summary
      ? ` ${t("stats.studySummary", {
          today: formatDuration(study.summary.todayMilliseconds),
          week: formatDuration(study.summary.last7DaysMilliseconds),
          month: formatDuration(study.summary.last30DaysMilliseconds),
          current: study.summary.currentStreakDays,
          longest: study.summary.longestStreakDays,
        })}`
      : "";
    speak(`${quizMessage}${studyMessage}`, language);
  };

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
      const command = result.transcript
        .toLowerCase()
        .trim()
        .replace(/[.,!?।]/g, "")
        .replace(/\s+/g, " ");
      if (command === "read stats" || command === "आँकड़े पढ़ो") {
        handleSpeakStats();
      } else if (command === "today" || command === "आज") {
        speak(
          t("stats.dayLabel", {
            date: t("stats.today"),
            duration: formatDuration(study.summary?.todayMilliseconds ?? 0),
          }),
          language,
        );
      } else if (command === "week" || command === "हफ़्ता") {
        speak(
          `${t("stats.last7")}: ${formatDuration(
            study.summary?.last7DaysMilliseconds ?? 0,
          )}`,
          language,
        );
      } else if (command === "month" || command === "महीना") {
        speak(
          `${t("stats.last30")}: ${formatDuration(
            study.summary?.last30DaysMilliseconds ?? 0,
          )}`,
          language,
        );
      } else if (command === "streak" || command === "सिलसिला") {
        speak(
          t("stats.streakSummary", {
            current: study.summary?.currentStreakDays ?? 0,
            longest: study.summary?.longestStreakDays ?? 0,
          }),
          language,
        );
      }
    }
  }, [
    consumeRecognitionResult,
    language,
    recognitionResults,
    speak,
    study.summary,
    t,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t("stats.title")}</h1>
          <button
            onClick={handleSpeakStats}
            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            aria-label={t("stats.read")}
            data-testid="button-speak-stats"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Card data-testid="study-stats-card">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="mr-2 h-5 w-5 text-primary" aria-hidden="true" />
              {t("stats.studyTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {study.error ? (
              <p role="alert" className="text-sm text-destructive">
                {language === "hindi"
                  ? t("stats.loadErrorHindi")
                  : t("stats.loadError", { error: study.error })}
              </p>
            ) : study.loading || !study.summary ? (
              <p role="status" className="text-sm text-muted-foreground">
                {t("stats.loading")}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t("stats.today")}
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-today"
                    >
                      {formatDuration(study.summary.todayMilliseconds)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t("stats.last7")}
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-7-days"
                    >
                      {formatDuration(study.summary.last7DaysMilliseconds)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t("stats.last30")}
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-30-days"
                    >
                      {formatDuration(study.summary.last30DaysMilliseconds)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t("stats.currentStreak")}
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-current-streak"
                    >
                      {t("stats.days", {
                        count: study.summary.currentStreakDays,
                      })}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t("stats.longestStreak")}
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-longest-streak"
                    >
                      {t("stats.days", {
                        count: study.summary.longestStreakDays,
                      })}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground">
                  {t("stats.idleNote")}
                </p>
                <StudyActivityCalendar weeks={study.calendarWeeks} />
              </>
            )}
          </CardContent>
        </Card>

        {/* Overall Statistics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <ChartNoAxesCombined
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              {t("stats.overall")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <div
                  className="text-2xl font-bold text-primary"
                  data-testid="stat-attempted"
                >
                  {stats.attempted}
                </div>
                <div className="text-sm text-muted-foreground">
                  {t("stats.questionsAttempted")}
                </div>
              </div>
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <div
                  className="text-2xl font-bold text-accent"
                  data-testid="stat-correct"
                >
                  {stats.correct}
                </div>
                <div className="text-sm text-muted-foreground">
                  {t("stats.correctAnswers")}
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>{t("stats.accuracy")}</span>
                <span className="font-medium" data-testid="stat-accuracy">
                  {Math.round(stats.accuracy)}%
                </span>
              </div>
              <Progress value={stats.accuracy} className="h-3" />
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">
                  {t("stats.skipped")}
                </span>
                <div className="font-medium" data-testid="stat-skipped">
                  {t("stats.skippedQuestions", { count: stats.skipped })}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("stats.quizzesCompleted")}
                </span>
                <div className="font-medium" data-testid="stat-attempt-count">
                  {stats.attemptCount}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Performance Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <ChartPie
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              {t("stats.breakdown")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span>{t("stats.correctAnswers")}</span>
                <div className="flex items-center space-x-2">
                  <Progress
                    value={(stats.correct / Math.max(stats.attempted, 1)) * 100}
                    className="w-20 h-2"
                  />
                  <span className="text-sm font-medium w-12 text-right">
                    {stats.attempted > 0
                      ? Math.round((stats.correct / stats.attempted) * 100)
                      : 0}
                    %
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span>{t("stats.incorrectAnswers")}</span>
                <div className="flex items-center space-x-2">
                  <Progress
                    value={(stats.wrong / Math.max(stats.attempted, 1)) * 100}
                    className="w-20 h-2"
                  />
                  <span className="text-sm font-medium w-12 text-right">
                    {stats.attempted > 0
                      ? Math.round((stats.wrong / stats.attempted) * 100)
                      : 0}
                    %
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span>{t("stats.skippedHeading")}</span>
                <div className="flex items-center space-x-2">
                  <Progress
                    value={Math.min(
                      (stats.skipped / Math.max(stats.totalQuestions, 1)) * 100,
                      100,
                    )}
                    className="w-20 h-2"
                  />
                  <span className="text-sm font-medium w-12 text-right">
                    {stats.skipped}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span>{t("stats.progress")}</span>
                <div className="flex items-center space-x-2">
                  <Progress
                    value={Math.min(
                      (stats.attempted / Math.max(stats.totalQuestions, 1)) *
                        100,
                      100,
                    )}
                    className="w-20 h-2"
                  />
                  <span className="text-sm font-medium w-12 text-right">
                    {stats.totalQuestions > 0
                      ? Math.round(
                          Math.min(
                            (stats.attempted / stats.totalQuestions) * 100,
                            100,
                          ),
                        )
                      : 0}
                    %
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Study Recommendations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Lightbulb
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              {t("stats.recommendations")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.accuracy < 50 && (
                <div className="p-3 bg-destructive/10 rounded-lg border-l-4 border-destructive">
                  <div className="flex items-center">
                    <TriangleAlert
                      className="mr-2 h-5 w-5 text-destructive"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{t("stats.focus")}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("stats.focusDetail")}
                  </p>
                </div>
              )}

              {stats.accuracy >= 50 && stats.accuracy < 75 && (
                <div className="p-3 bg-primary/10 rounded-lg border-l-4 border-primary">
                  <div className="flex items-center">
                    <ChartNoAxesCombined
                      className="mr-2 h-5 w-5 text-primary"
                      aria-hidden="true"
                    />
                    <span className="font-medium">
                      {t("stats.goodProgress")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("stats.goodProgressDetail")}
                  </p>
                </div>
              )}

              {stats.accuracy >= 75 && (
                <div className="p-3 bg-accent/10 rounded-lg border-l-4 border-accent">
                  <div className="flex items-center">
                    <Trophy
                      className="mr-2 h-5 w-5 text-accent"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{t("stats.excellent")}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("stats.excellentDetail")}
                  </p>
                </div>
              )}

              {stats.attempted < 10 && (
                <div className="p-3 bg-muted rounded-lg border-l-4 border-muted-foreground">
                  <div className="flex items-center">
                    <Play
                      className="mr-2 h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{t("stats.getStarted")}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("stats.getStartedDetail")}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      <BottomNavigation currentPage="analytics" />
    </div>
  );
}
import { useEffect } from "react";
