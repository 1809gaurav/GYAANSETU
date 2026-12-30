import { useEffect } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import VoiceStatus from "@/features/voice/voice-status";
import VoiceCommands from "@/features/voice/voice-commands";
import ProgressOverview from "@/features/progress/progress-overview";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useProgress } from "@/hooks/use-progress";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { toast } from "@/hooks/use-toast";
import type { ProgressStats } from "@shared/schema";
import { voiceCommandProcessor } from "@/lib/voice-commands";
import {
  getPageVoiceHelp,
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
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
  const t = useTranslation();
  const { speak, stop: stopSpeaking } = useTTS();
  const {
    isListening,
    recognitionResults,
    startListening,
    stopListening,
    isSupported: speechSupported,
    consumeRecognitionResult,
    toggleListening,
  } = useSpeechRecognition();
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
    const languageLabel =
      language === "english" ? t("home.english") : t("home.hindi");
    const message = t("common.languageChanged", { language: languageLabel });
    speak(message, language);
    toast({
      title: message,
      description: t("common.interfaceLanguageChanged", {
        language: languageLabel,
      }),
    });
  };

  const handleVoiceCommand = (command: string) => {
    const result = voiceCommandProcessor.processCommand(command, {
      inQuiz: false,
      currentLanguage,
    });

    if (!result) {
      speak(t("voice.unknown"), currentLanguage);
      return;
    }

    switch (result.action) {
      case "start_quiz":
        setLocation("/quiz");
        speak(t("home.chooseSubject"), currentLanguage);
        break;
      case "repeat_last":
        speak(t("home.welcome"), currentLanguage);
        break;
      case "stop_listening":
        stopListening();
        stopSpeaking();
        break;
      case "start_listening":
        startListening();
        speak(t("voice.activatedMessage"), currentLanguage);
        break;
      case "show_help":
        speak(getPageVoiceHelp("/", currentLanguage), currentLanguage);
        break;
      case "download_pack":
        speak(t("quiz.packDownloadUnavailable"), currentLanguage);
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
        speak(t("common.commandUnavailable"), currentLanguage);
    }
  };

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

  const startQuiz = () => {
    speak(t("home.chooseSubject"), currentLanguage);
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
            {t("home.languageHeading")}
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
              {t("home.english")}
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
              {t("home.hindi")}
            </Button>
          </div>
        </section>

        <VoiceCommands
          isListening={isListening}
          onVoiceToggle={toggleListening}
          onRepeat={() => speak(t("home.welcome"), currentLanguage)}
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
            {t("home.sscExams")}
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
                  {t("home.chooseQuiz")}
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
            {t("home.otherExams")}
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
                  {t("home.comingSoon")}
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
            {t("home.startQuiz")}
          </Button>
          <Button
            className="w-full gyansetu-button gyansetu-button-secondary"
            onClick={() => setLocation("/results")}
            data-testid="button-view-results"
          >
            {t("home.lastResult")}
          </Button>
          <Button
            className="w-full gyansetu-button gyansetu-button-secondary"
            onClick={() => setLocation("/analytics")}
            data-testid="button-progress-report"
          >
            <ChartNoAxesCombined className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("home.progressReport")}
          </Button>
        </section>
      </main>
      <BottomNavigation currentPage="home" />
    </div>
  );
}
