import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import VoiceStatus from "@/features/voice/voice-status";
import VoiceCommands from "@/features/voice/voice-commands";
import ProgressOverview from "@/features/progress/progress-overview";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { useProgress } from "@/hooks/use-progress";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { toast } from "@/hooks/use-toast";
import type { ProgressStats } from "@shared/schema";
import { voiceCommandProcessor } from "@/lib/voice-commands";
import { isNewRecognitionResult } from "@/lib/voice-results";
import {
  ChartNoAxesCombined,
  Globe,
  Languages,
  PlayCircle,
} from "lucide-react";

const SSC_EXAMS = ["SSC CGL", "SSC CHSL", "SSC MTS"];
const COMING_SOON_EXAMS = ["UPSC", "Banking"];

export default function Home() {
  const [, setLocation] = useLocation();
  const { language: currentLanguage, setLanguage } = useLanguage();
  const { speak, stop: stopSpeaking } = useTTS();
  const {
    isListening,
    recognitionResult,
    startListening,
    stopListening,
    isSupported: speechSupported,
  } = useSpeechRecognition(currentLanguage);
  const lastProcessedResultId = useRef<number | null>(null);
  const progress = useProgress();
  const stats: ProgressStats = {
    totalQuestions: progress.totalQuestions,
    attempted: progress.attempted,
    correct: progress.correct,
    accuracy: progress.accuracy,
    timeSpent: 0,
  };

  const handleLanguageChange = (language: "english" | "hindi") => {
    setLanguage(language);
    const message =
      language === "english"
        ? "Language changed to English"
        : "भाषा हिंदी में बदली गई";
    speak(message, language);
    toast({
      title: "Language Changed",
      description: `Interface language changed to ${language === "english" ? "English" : "Hindi"}`,
    });
  };

  const handleVoiceCommand = (command: string) => {
    const result = voiceCommandProcessor.processCommand(command, {
      inQuiz: false,
      currentLanguage,
    });

    if (!result) {
      speak(
        currentLanguage === "english"
          ? "Sorry, I did not understand that command. Say help for available commands."
          : "क्षमा करें, मैं वह कमांड नहीं समझ पाया। मदद कहें।",
        currentLanguage,
      );
      return;
    }

    switch (result.action) {
      case "start_quiz":
        setLocation("/quiz");
        speak("Choose a subject to start your quiz.", currentLanguage);
        break;
      case "repeat_last":
        speak(
          "Welcome to GyanSetu. Choose an SSC exam or start a quiz.",
          currentLanguage,
        );
        break;
      case "stop_listening":
        stopListening();
        stopSpeaking();
        break;
      case "start_listening":
        startListening();
        speak("Voice commands activated. I am listening.", currentLanguage);
        break;
      case "show_help":
        speak(
          voiceCommandProcessor.getHelpText(currentLanguage),
          currentLanguage,
        );
        break;
      case "download_pack":
        speak(
          "Pack downloads are not available in this version.",
          currentLanguage,
        );
        break;
      case "activate_ai":
        setLocation("/gyansarthi");
        break;
      case "set_language": {
        const language = result.parameters?.language;
        if (language === "english" || language === "hindi") {
          handleLanguageChange(language);
        }
        break;
      }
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
      default:
        speak("That command is not available on this screen.", currentLanguage);
    }
  };

  useEffect(() => {
    if (
      recognitionResult &&
      isNewRecognitionResult(
        lastProcessedResultId.current,
        recognitionResult.id,
      )
    ) {
      lastProcessedResultId.current = recognitionResult.id;
      handleVoiceCommand(recognitionResult.transcript);
    }
  }, [handleVoiceCommand, recognitionResult]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const welcomeMessage =
        currentLanguage === "english"
          ? "Welcome to GyanSetu. Choose an SSC exam or start a quiz."
          : "ज्ञानसेतु में आपका स्वागत है। एसएससी परीक्षा चुनें या क्विज़ शुरू करें।";
      speak(welcomeMessage, currentLanguage);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [currentLanguage, speak]);

  const startQuiz = () => {
    speak("Choose a subject to start your quiz.", currentLanguage);
    setLocation("/quiz");
  };

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <VoiceStatus
        isListening={isListening}
        isSupported={speechSupported}
        currentLanguage={currentLanguage}
      />

      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <section className="gyansetu-card" aria-labelledby="language-heading">
          <h2 id="language-heading" className="text-lg font-semibold mb-3">
            Select Language / भाषा चुनें
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Button
              className={`gyansetu-button ${
                currentLanguage === "english"
                  ? "gyansetu-button-primary"
                  : "gyansetu-button-secondary"
              }`}
              onClick={() => handleLanguageChange("english")}
              aria-pressed={currentLanguage === "english"}
              data-testid="button-select-english"
            >
              <Globe className="mr-2 h-4 w-4" aria-hidden="true" />
              English
            </Button>
            <Button
              className={`gyansetu-button ${
                currentLanguage === "hindi"
                  ? "gyansetu-button-primary"
                  : "gyansetu-button-secondary"
              }`}
              onClick={() => handleLanguageChange("hindi")}
              aria-pressed={currentLanguage === "hindi"}
              data-testid="button-select-hindi"
            >
              <Languages className="mr-2 h-4 w-4" aria-hidden="true" />
              हिंदी
            </Button>
          </div>
        </section>

        <VoiceCommands
          isListening={isListening}
          onVoiceToggle={() => {
            if (isListening) stopListening();
            else startListening();
          }}
          onRepeat={() =>
            speak(
              "Welcome to GyanSetu. Choose an SSC exam or start a quiz.",
              currentLanguage,
            )
          }
          onHelp={() =>
            speak(
              voiceCommandProcessor.getHelpText(currentLanguage),
              currentLanguage,
            )
          }
          currentLanguage={currentLanguage}
        />

        <section className="gyansetu-card" aria-labelledby="ssc-exams-heading">
          <h2 id="ssc-exams-heading" className="text-lg font-semibold mb-3">
            SSC Exams
          </h2>
          <div className="space-y-3">
            {SSC_EXAMS.map((exam) => (
              <div
                key={exam}
                className="border border-border rounded-lg p-4 flex items-center justify-between gap-3"
              >
                <h3 className="font-semibold">{exam}</h3>
                <Button
                  className="gyansetu-button gyansetu-button-primary"
                  onClick={startQuiz}
                  data-testid={`button-start-${exam.toLowerCase().replaceAll(" ", "-")}`}
                >
                  Choose Quiz
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section
          className="gyansetu-card"
          aria-labelledby="coming-soon-heading"
        >
          <h2 id="coming-soon-heading" className="text-lg font-semibold mb-3">
            Other Exams
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {COMING_SOON_EXAMS.map((exam) => (
              <div
                key={exam}
                className="border border-border rounded-lg p-4 text-center"
                data-testid={`exam-${exam.toLowerCase().replaceAll(" ", "-")}-coming-soon`}
              >
                <h3 className="font-semibold">{exam}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Coming soon
                </p>
              </div>
            ))}
          </div>
        </section>

        <ProgressOverview
          stats={stats}
          currentLanguage={currentLanguage}
          onSpeak={speak}
        />

        <section className="space-y-3">
          <Button
            className="w-full gyansetu-button gyansetu-button-primary text-lg"
            onClick={startQuiz}
            data-testid="button-start-quiz"
          >
            <PlayCircle className="mr-3 h-6 w-6" aria-hidden="true" />
            Start Quiz Session
          </Button>
          <Button
            className="w-full gyansetu-button gyansetu-button-secondary"
            onClick={() => setLocation("/results")}
            data-testid="button-view-results"
          >
            View Last Result
          </Button>
          <Button
            className="w-full gyansetu-button gyansetu-button-secondary"
            onClick={() => setLocation("/analytics")}
            data-testid="button-progress-report"
          >
            <ChartNoAxesCombined className="mr-2 h-4 w-4" aria-hidden="true" />
            Progress Report
          </Button>
        </section>
      </main>
      <BottomNavigation currentPage="home" />
    </div>
  );
}
