import { useCallback, useEffect, useMemo, useState } from "react";
import { Redirect, useLocation, useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import BottomNavigation from "@/components/layout/bottom-navigation";
import TricolorHeader from "@/components/layout/tricolor-header";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { useAuth, getServerAttemptResult } from "@/hooks/use-auth";
import { toast } from "@/hooks/use-toast";
import {
  createQuizAttempt,
  getQuestionDisplayContent,
  QUESTION_SUBJECTS,
  type QuizCategory,
} from "@/lib/question-bank";
import {
  createQuizResult,
  notifyProgressChanged,
  saveQuizResult,
  upsertQuizResult,
} from "@/lib/quiz-progress";
import { voiceCommandProcessor } from "@/lib/voice-commands";
import {
  getVoiceConfirmationResponse,
  isGlobalVoiceCommand,
  getVoiceNavigationPath,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mic,
  RotateCcw,
  SkipForward,
} from "lucide-react";

const QUIZ_CATEGORIES: readonly QuizCategory[] = [...QUESTION_SUBJECTS, "mix"];

function isQuizCategory(
  category: string | undefined,
): category is QuizCategory {
  return (
    category !== undefined &&
    QUIZ_CATEGORIES.some((candidate) => candidate === category)
  );
}

function QuizAttemptPage({ category }: { category: QuizCategory }) {
  const [, setLocation] = useLocation();
  const { language, setLanguage } = useLanguage();
  const t = useTranslation();
  const { user, authenticatedFetch } = useAuth();
  const { speak, stop: stopSpeaking } = useTTS();
  const {
    recognitionResults,
    isListening,
    startListening,
    stopListening,
    consumeRecognitionResult,
    toggleListening,
  } = useSpeechRecognition();
  const questions = useMemo(() => createQuizAttempt(category), [category]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array.from({ length: questions.length }, (): number | null => null),
  );
  const [showExplanation, setShowExplanation] = useState(false);
  const [markedQuestions, setMarkedQuestions] = useState<boolean[]>(() =>
    Array.from({ length: questions.length }, () => false),
  );
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [pendingFinishAnswers, setPendingFinishAnswers] = useState<
    readonly (number | null)[] | null
  >(null);

  const currentQuestion = questions[questionIndex];
  const displayContent = useMemo(
    () => getQuestionDisplayContent(currentQuestion, language),
    [currentQuestion, language],
  );
  const selectedAnswer = answers[questionIndex];
  const isLastQuestion = questionIndex === questions.length - 1;
  const isMarked = markedQuestions[questionIndex] ?? false;

  const requestFinish = useCallback(
    (finalAnswers: readonly (number | null)[]) => {
      stopSpeaking();
      setPendingFinishAnswers(finalAnswers);
      setConfirmFinish(true);
      speak(t("quiz.finishConfirm"), language);
    },
    [language, speak, stopSpeaking, t],
  );

  const finishQuiz = useCallback(
    async (finalAnswers: readonly (number | null)[]) => {
      try {
        const localResult = createQuizResult(category, questions, finalAnswers);
        saveQuizResult(localResult, window.localStorage);
        notifyProgressChanged();
        let result = localResult;
        if (user) {
          try {
            const response = await authenticatedFetch("/api/quiz-attempts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: localResult.id,
                category: localResult.category,
                completedAt: localResult.completedAt,
                answers: localResult.answers,
              }),
            });
            let payload: unknown;
            try {
              payload = await response.json();
            } catch {
              throw new Error("The server returned an invalid response");
            }
            if (!response.ok) {
              throw new Error(
                `Your result could not be synchronized (${response.status})`,
              );
            }
            result = getServerAttemptResult(payload);
            upsertQuizResult(result, window.localStorage);
            notifyProgressChanged();
          } catch (error) {
            console.error("Could not synchronize quiz result:", error);
            toast({
              title: t("quiz.resultSavedLocalTitle"),
              description: t("quiz.resultSavedLocalDescription"),
              variant: "destructive",
            });
          }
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
        setLocation("/results");
      } catch (error) {
        console.error("Could not save quiz progress:", error);
        toast({
          title: t("quiz.saveFailedTitle"),
          description: t("quiz.saveFailedDescription"),
          variant: "destructive",
        });
      }
    },
    [
      authenticatedFetch,
      category,
      language,
      questions,
      setLocation,
      speak,
      t,
      user,
    ],
  );

  const advanceToNextQuestion = useCallback(() => {
    if (isLastQuestion) {
      requestFinish(answers);
      return;
    }

    stopSpeaking();
    setQuestionIndex((index) => index + 1);
    setShowExplanation(false);
  }, [answers, isLastQuestion, requestFinish, stopSpeaking]);

  const confirmFinishQuiz = useCallback(() => {
    setConfirmFinish(false);
    const finalAnswers = pendingFinishAnswers ?? answers;
    setPendingFinishAnswers(null);
    void finishQuiz(finalAnswers);
  }, [answers, finishQuiz, pendingFinishAnswers]);

  const toggleMarked = useCallback(() => {
    setMarkedQuestions((current) => {
      const updated = [...current];
      updated[questionIndex] = !updated[questionIndex];
      return updated;
    });
    speak(
      isMarked ? t("quiz.unmarkedAnnouncement") : t("quiz.markedAnnouncement"),
      language,
    );
  }, [isMarked, language, questionIndex, speak, t]);

  const skipCurrentQuestion = useCallback(() => {
    const updatedAnswers = [...answers];
    updatedAnswers[questionIndex] = null;
    setAnswers(updatedAnswers);

    if (isLastQuestion) {
      requestFinish(updatedAnswers);
      return;
    }

    stopSpeaking();
    setQuestionIndex((index) => index + 1);
    setShowExplanation(false);
  }, [answers, isLastQuestion, questionIndex, requestFinish, stopSpeaking]);

  const selectOption = useCallback(
    (optionIndex: number) => {
      setAnswers((previousAnswers) => {
        const updatedAnswers = [...previousAnswers];
        updatedAnswers[questionIndex] = optionIndex;
        return updatedAnswers;
      });

      const optionLetter = String.fromCharCode(65 + optionIndex);
      speak(
        t("quiz.selectedOption", {
          letter: optionLetter,
          answer: displayContent.options[optionIndex] ?? "",
        }),
        language,
      );
    },
    [displayContent.options, language, questionIndex, speak, t],
  );

  const readQuestion = useCallback(() => {
    const questionNumber = t("quiz.questionRead", {
      current: questionIndex + 1,
      total: questions.length,
    });
    const options = displayContent.options
      .map((option, index) => {
        const label = t("quiz.option", {
          letter: String.fromCharCode(65 + index),
        });
        return `${label}: ${option}`;
      })
      .join(". ");

    speak(
      `${questionNumber}. ${displayContent.question}. ${options}.`,
      language,
    );
  }, [
    displayContent.options,
    displayContent.question,
    language,
    questionIndex,
    questions.length,
    speak,
    t,
  ]);

  const handleVoiceCommand = useCallback(
    (command: string) => {
      if (confirmFinish) {
        const response = getVoiceConfirmationResponse(command);
        if (response === "yes") {
          confirmFinishQuiz();
          return;
        }
        if (response === "no") {
          setConfirmFinish(false);
          setPendingFinishAnswers(null);
          speak(t("quiz.finishNo"), language);
          return;
        }
      }

      const result = voiceCommandProcessor.processCommand(command, {
        inQuiz: true,
        currentLanguage: language,
      });

      if (!result) {
        speak(t("voice.unknown"), language);
        return;
      }

      switch (result.action) {
        case "navigate_home":
          setLocation("/");
          break;
        case "navigate_profile":
          setLocation("/profile");
          break;
        case "navigate_analytics":
          setLocation("/analytics");
          break;
        case "navigate_guide":
          setLocation("/schedules");
          break;
        case "start_quiz":
          setLocation("/quiz");
          break;
        case "repeat_last":
          readQuestion();
          break;
        case "mark_question":
          toggleMarked();
          break;
        case "finish_quiz":
          requestFinish(answers);
          break;
        case "stop_listening":
          stopListening();
          stopSpeaking();
          break;
        case "start_listening":
          startListening();
          break;
        case "show_help":
          speak(voiceCommandProcessor.getHelpText(language), language);
          break;
        case "select_option": {
          const option = result.parameters?.option;
          if (option && ["a", "b", "c", "d"].includes(option)) {
            const optionIndex = option.charCodeAt(0) - 97;
            if (optionIndex < displayContent.options.length) {
              selectOption(optionIndex);
            }
          }
          break;
        }
        case "submit_answer":
        case "show_explanation":
          stopSpeaking();
          if (selectedAnswer === null) {
            speak(t("quiz.chooseFirst"), language);
          } else {
            setShowExplanation(true);
            if (result.action === "show_explanation") {
              speak(displayContent.explanation, language);
            }
          }
          break;
        case "next_question":
          if (showExplanation) advanceToNextQuestion();
          else skipCurrentQuestion();
          break;
        case "skip_question":
          skipCurrentQuestion();
          break;
        case "previous_question":
          if (questionIndex > 0) {
            stopSpeaking();
            setQuestionIndex((index) => index - 1);
            setShowExplanation(false);
          }
          break;
        case "set_language": {
          const newLanguage = result.parameters?.language;
          if (newLanguage === "english" || newLanguage === "hindi") {
            setLanguage(newLanguage);
          }
          break;
        }
        case "download_pack":
          speak(t("quiz.packDownloadUnavailable"), language);
          break;
        case "activate_ai":
          setLocation("/gyansarthi");
          break;
        default:
          break;
      }
    },
    [
      advanceToNextQuestion,
      confirmFinish,
      confirmFinishQuiz,
      displayContent,
      language,
      questionIndex,
      requestFinish,
      readQuestion,
      selectedAnswer,
      selectOption,
      setLanguage,
      setLocation,
      skipCurrentQuestion,
      speak,
      startListening,
      stopListening,
      stopSpeaking,
      showExplanation,
      t,
      toggleMarked,
    ],
  );

  useEffect(() => {
    for (const result of recognitionResults) {
      if (
        consumeRecognitionResult(result.id) &&
        !getVoiceNavigationPath(result.transcript) &&
        !isGlobalVoiceCommand(result.transcript) &&
        !isStopListeningCommand(result.transcript)
      ) {
        handleVoiceCommand(result.transcript);
      }
    }
  }, [consumeRecognitionResult, handleVoiceCommand, recognitionResults]);

  useEffect(() => {
    if (!showExplanation) {
      const timer = window.setTimeout(readQuestion, 500);
      return () => window.clearTimeout(timer);
    }
  }, [readQuestion, showExplanation]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <div className="px-6 py-4 bg-card border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">
            {t("quiz.questionPosition", {
              current: questionIndex + 1,
              total: questions.length,
            })}
          </span>
          <span className="text-sm text-muted-foreground">
            {Math.round(((questionIndex + 1) / questions.length) * 100)}%
            {t("quiz.completePercent", {
              percent: Math.round(
                ((questionIndex + 1) / questions.length) * 100,
              ),
            })}
          </span>
        </div>
        <Progress
          value={((questionIndex + 1) / questions.length) * 100}
          className="h-2"
        />
      </div>

      <div className="px-6 py-3 bg-muted/50 border-b border-border">
        <div className="flex items-center justify-between">
          <Button
            size="sm"
            variant={isListening ? "default" : "secondary"}
            onClick={toggleListening}
            data-testid="button-voice-toggle"
          >
            <Mic
              className={`mr-2 h-4 w-4 ${isListening ? "animate-pulse" : ""}`}
              aria-hidden="true"
            />
            {isListening ? t("quiz.listening") : t("quiz.voice")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={readQuestion}
            data-testid="button-repeat-question"
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("quiz.repeat")}
          </Button>
        </div>
      </div>

      <main className="flex-1 px-6 py-6" role="main">
        <Card className="mb-6">
          <CardContent className="pt-6">
            <h1
              className="text-lg font-semibold mb-4"
              data-testid="question-text"
            >
              {displayContent.question}
            </h1>
            {isMarked ? (
              <span className="mb-3 inline-block text-sm font-medium">
                {t("quiz.marked")}
              </span>
            ) : null}
            {!showExplanation ? (
              <div className="space-y-3">
                {displayContent.options.map((option, index) => (
                  <Button
                    key={`${currentQuestion.id}-${index}`}
                    variant={selectedAnswer === index ? "default" : "secondary"}
                    className="w-full text-left justify-start p-4 h-auto"
                    onClick={() => selectOption(index)}
                    data-testid={`button-option-${String.fromCharCode(97 + index)}`}
                  >
                    <span className="font-medium mr-3">
                      {String.fromCharCode(65 + index)}.
                    </span>
                    {option}
                  </Button>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <h2 className="font-semibold mb-2">
                    {t("quiz.explanationHeading")}
                  </h2>
                  <p>{displayContent.explanation}</p>
                </div>
                <div className="p-4 bg-accent/10 rounded-lg">
                  <p className="font-medium">
                    {t("quiz.correctAnswer")}{" "}
                    {displayContent.options[currentQuestion.answer]}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          {!showExplanation ? (
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                onClick={skipCurrentQuestion}
                data-testid="button-skip"
              >
                <SkipForward className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("quiz.skip")}
              </Button>
              <Button
                onClick={() => setShowExplanation(true)}
                disabled={selectedAnswer === null}
                data-testid="button-submit-answer"
              >
                <Check className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("quiz.submit")}
              </Button>
            </div>
          ) : (
            <Button
              className="w-full"
              onClick={advanceToNextQuestion}
              data-testid="button-next-question"
            >
              <ArrowRight className="mr-2 h-4 w-4" aria-hidden="true" />
              {isLastQuestion ? t("quiz.finish") : t("quiz.next")}
            </Button>
          )}

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              stopSpeaking();
              setQuestionIndex((index) => Math.max(0, index - 1));
              setShowExplanation(false);
            }}
            disabled={questionIndex === 0}
            data-testid="button-previous"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("quiz.previous")}
          </Button>
          <Button
            variant="secondary"
            className="w-full"
            onClick={toggleMarked}
            aria-pressed={isMarked}
            data-testid="button-mark-question"
          >
            {isMarked ? t("quiz.unmark") : t("quiz.markForReview")}
          </Button>
          {confirmFinish ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-md border p-3"
            >
              <p>{t("quiz.finishConfirm")}</p>
              <p className="mt-2">{t("profile.confirmPrompt")}</p>
              <div className="mt-3 flex gap-2">
                <Button type="button" onClick={confirmFinishQuiz}>
                  {t("profile.confirmYes")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setConfirmFinish(false);
                    setPendingFinishAnswers(null);
                  }}
                >
                  {t("profile.confirmNo")}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </main>
      <BottomNavigation currentPage="quiz" />
    </div>
  );
}

export default function QuizPage() {
  const [matches, params] = useRoute("/quiz/:category");
  if (!matches || !isQuizCategory(params.category)) {
    return <Redirect to="/quiz" />;
  }
  return <QuizAttemptPage key={params.category} category={params.category} />;
}
