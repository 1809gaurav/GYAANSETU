import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useLanguage } from "@/hooks/use-language";
import { useProgress } from "@/hooks/use-progress";
import { useStudyStats } from "@/hooks/use-study-activity";
import { useTTS } from "@/hooks/use-tts";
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
  const { speak } = useTTS();
  const stats = useProgress();
  const study = useStudyStats();

  const handleSpeakStats = () => {
    const quizMessage = `Your performance statistics: ${stats.attemptCount} quizzes completed, ${stats.attempted} questions answered, ${stats.correct} correct, ${stats.wrong} wrong, and ${stats.skipped} skipped. Your accuracy rate is ${Math.round(stats.accuracy)} percent.`;
    const studyMessage = study.summary
      ? ` Study time: ${formatStudyDuration(study.summary.todayMilliseconds)} today, ${formatStudyDuration(study.summary.last7DaysMilliseconds)} in the last seven days, and ${formatStudyDuration(study.summary.last30DaysMilliseconds)} in the last thirty days. Current streak: ${study.summary.currentStreakDays} days. Longest streak: ${study.summary.longestStreakDays} days.`
      : "";
    speak(`${quizMessage}${studyMessage}`, language);
  };

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Performance Analytics</h1>
          <button
            onClick={handleSpeakStats}
            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            aria-label="Read statistics aloud"
            data-testid="button-speak-stats"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Card data-testid="study-stats-card">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="mr-2 h-5 w-5 text-primary" aria-hidden="true" />
              Study Stats
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {study.error ? (
              <p role="alert" className="text-sm text-destructive">
                Could not load device study activity: {study.error}
              </p>
            ) : study.loading || !study.summary ? (
              <p role="status" className="text-sm text-muted-foreground">
                Loading study stats...
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">Today</p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-today"
                    >
                      {formatStudyDuration(study.summary.todayMilliseconds)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">Last 7 days</p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-7-days"
                    >
                      {formatStudyDuration(study.summary.last7DaysMilliseconds)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      Last 30 days
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-time-30-days"
                    >
                      {formatStudyDuration(
                        study.summary.last30DaysMilliseconds,
                      )}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      Current streak
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-current-streak"
                    >
                      {study.summary.currentStreakDays} days
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      Longest streak
                    </p>
                    <p
                      className="text-lg font-semibold"
                      data-testid="study-longest-streak"
                    >
                      {study.summary.longestStreakDays} days
                    </p>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground">
                  Active time pauses after 5 idle minutes. Read-aloud time is
                  counted. 10 minutes of study in a day counts toward a streak.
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
              Overall Performance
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
                  Questions Attempted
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
                  Correct Answers
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Accuracy Rate</span>
                <span className="font-medium" data-testid="stat-accuracy">
                  {Math.round(stats.accuracy)}%
                </span>
              </div>
              <Progress value={stats.accuracy} className="h-3" />
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Skipped:</span>
                <div className="font-medium" data-testid="stat-skipped">
                  {stats.skipped} questions
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">
                  Quizzes Completed:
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
              Performance Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span>Correct Answers</span>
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
                <span>Incorrect Answers</span>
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
                <span>Skipped Questions</span>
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
                <span>Progress</span>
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
              Study Recommendations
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
                    <span className="font-medium">Focus on fundamentals</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Your accuracy is below 50%. Review basic concepts before
                    attempting more questions.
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
                    <span className="font-medium">Good progress</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    You're improving! Focus on practicing more questions to
                    increase accuracy.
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
                    <span className="font-medium">Excellent performance</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Great job! Consider attempting more challenging question
                    sets.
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
                    <span className="font-medium">Get started</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Attempt more questions to get better insights into your
                    performance.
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
