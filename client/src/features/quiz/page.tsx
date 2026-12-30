import { useCallback, useEffect, useMemo, useState } from "react";
import { Redirect, useLocation, useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import BottomNavigation from "@/components/layout/bottom-navigation";
import TricolorHeader from "@/components/layout/tricolor-header";
import { useLanguage } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { useAuth, getServerAttemptResult } from "@/hooks/use-auth";
import { toast } from "@/hooks/use-toast";
import {
  createQuizAttempt,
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

  const currentQuestion = questions[questionIndex];
  const selectedAnswer = answers[questionIndex];
  const isLastQuestion = questionIndex === questions.length - 1;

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
              title: "Result saved on this device",
              description:
                "The server could not synchronize this attempt. It will be retried after you sign in again.",
              variant: "destructive",
            });
          }
        }
        speak(
          `Quiz complete. ${result.correct} correct, ${result.wrong} wrong, and ${result.skipped} skipped.`,
          language,
        );
        setLocation("/results");
      } catch (error) {
        console.error("Could not save quiz progress:", error);
        toast({
          title: "Progress could not be saved",
          description:
            "Your result was not saved on this device. Please try finishing again.",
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
      user,
    ],
  );

  const advanceToNextQuestion = useCallback(() => {
    if (isLastQuestion) {
      finishQuiz(answers);
      return;
    }

    setQuestionIndex((index) => index + 1);
    setShowExplanation(false);
  }, [answers, finishQuiz, isLastQuestion]);

  const skipCurrentQuestion = useCallback(() => {
    const updatedAnswers = [...answers];
    updatedAnswers[questionIndex] = null;
    setAnswers(updatedAnswers);

    if (isLastQuestion) {
      finishQuiz(updatedAnswers);
      return;
    }

    setQuestionIndex((index) => index + 1);
    setShowExplanation(false);
  }, [answers, finishQuiz, isLastQuestion, questionIndex]);

  const selectOption = useCallback(
    (optionIndex: number) => {
      setAnswers((previousAnswers) => {
        const updatedAnswers = [...previousAnswers];
        updatedAnswers[questionIndex] = optionIndex;
        return updatedAnswers;
      });

      const optionLetter = String.fromCharCode(65 + optionIndex);
      speak(
        `Selected option ${optionLetter}: ${currentQuestion.options[optionIndex]}`,
        language,
      );
    },
    [currentQuestion, language, questionIndex, speak],
  );

  const readQuestion = useCallback(() => {
    const questionNumber =
      language === "english"
        ? `Question ${questionIndex + 1} of ${questions.length}`
        : `प्रश्न ${questionIndex + 1} कुल ${questions.length} में से`;
    const options = currentQuestion.options
      .map((option, index) => {
        const label =
          language === "english"
            ? `Option ${String.fromCharCode(65 + index)}`
            : `विकल्प ${String.fromCharCode(65 + index)}`;
        return `${label}: ${option}`;
      })
      .join(". ");

    speak(
      `${questionNumber}. ${currentQuestion.question}. ${options}.`,
      language,
    );
  }, [currentQuestion, language, questionIndex, questions.length, speak]);

  const handleVoiceCommand = useCallback(
    (command: string) => {
      const result = voiceCommandProcessor.processCommand(command, {
        inQuiz: true,
        currentLanguage: language,
      });

      if (!result) {
        speak(
          language === "english"
            ? "Sorry, I did not understand that command. Say help for available commands."
            : "क्षमा करें, मैं वह कमांड नहीं समझ पाया। मदद कहें।",
          language,
        );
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
            if (optionIndex < currentQuestion.options.length) {
              selectOption(optionIndex);
            }
          }
          break;
        }
        case "submit_answer":
        case "show_explanation":
          if (selectedAnswer === null) {
            speak(
              language === "english"
                ? "Choose an answer first, or say skip."
                : "पहले उत्तर चुनें या छोड़ो कहें।",
              language,
            );
          } else {
            setShowExplanation(true);
            if (result.action === "show_explanation") {
              speak(currentQuestion.explanation, language);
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
          speak("Pack downloads are not available in this version.", language);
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
      currentQuestion,
      language,
      questionIndex,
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
    ],
  );

  useEffect(() => {
    for (const result of recognitionResults) {
      if (
        consumeRecognitionResult(result.id) &&
        !getVoiceNavigationPath(result.transcript) &&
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
            Question {questionIndex + 1} of {questions.length}
          </span>
          <span className="text-sm text-muted-foreground">
            {Math.round(((questionIndex + 1) / questions.length) * 100)}%
            Complete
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
            {isListening ? "Listening..." : "Voice"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={readQuestion}
            data-testid="button-repeat-question"
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            Repeat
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
              {currentQuestion.question}
            </h1>
            {!showExplanation ? (
              <div className="space-y-3">
                {currentQuestion.options.map((option, index) => (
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
                  <h2 className="font-semibold mb-2">Explanation:</h2>
                  <p>{currentQuestion.explanation}</p>
                </div>
                <div className="p-4 bg-accent/10 rounded-lg">
                  <p className="font-medium">
                    Correct Answer:{" "}
                    {currentQuestion.options[currentQuestion.answer]}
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
                Skip
              </Button>
              <Button
                onClick={() => setShowExplanation(true)}
                disabled={selectedAnswer === null}
                data-testid="button-submit-answer"
              >
                <Check className="mr-2 h-4 w-4" aria-hidden="true" />
                Submit
              </Button>
            </div>
          ) : (
            <Button
              className="w-full"
              onClick={advanceToNextQuestion}
              data-testid="button-next-question"
            >
              <ArrowRight className="mr-2 h-4 w-4" aria-hidden="true" />
              {isLastQuestion ? "Finish Quiz" : "Next Question"}
            </Button>
          )}

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setQuestionIndex((index) => Math.max(0, index - 1));
              setShowExplanation(false);
            }}
            disabled={questionIndex === 0}
            data-testid="button-previous"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Previous
          </Button>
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
