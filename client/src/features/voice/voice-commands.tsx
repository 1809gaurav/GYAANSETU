import { Button } from "@/components/ui/button";
import { CircleHelp, Mic, RotateCcw, Volume2 } from "lucide-react";
import { useLocation } from "wouter";
import { translate } from "@/lib/translations";

interface VoiceCommandsProps {
  isListening: boolean;
  onVoiceToggle: () => void;
  onRepeat: () => void;
  onHelp: () => void;
  currentLanguage: "english" | "hindi";
}

export default function VoiceCommands({
  isListening,
  onVoiceToggle,
  onRepeat,
  onHelp,
  currentLanguage,
}: VoiceCommandsProps) {
  const [, setLocation] = useLocation();
  const t = (key: Parameters<typeof translate>[0]) =>
    translate(key, currentLanguage);

  return (
    <section className="gyansetu-card" aria-labelledby="voice-commands-heading">
      <h2 id="voice-commands-heading" className="text-lg font-semibold mb-3">
        {t("voice.commandsTitle")}
      </h2>

      <div className="grid grid-cols-2 gap-3">
        <Button
          className={`gyansetu-button ${
            isListening
              ? "gyansetu-button-accent speaking-indicator"
              : "gyansetu-button-accent"
          }`}
          onClick={onVoiceToggle}
          aria-label={
            isListening
              ? t("voice.stopListeningButton")
              : t("voice.startListening")
          }
          data-testid="button-voice-toggle"
        >
          <Mic
            className={`mr-2 h-4 w-4 ${isListening ? "animate-pulse" : ""}`}
            aria-hidden="true"
          />
          {isListening ? t("quiz.listening") : t("voice.listen")}
        </Button>

        <Button
          className="gyansetu-button gyansetu-button-secondary"
          onClick={onRepeat}
          aria-label={t("voice.repeat")}
          data-testid="button-repeat"
        >
          <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
          {t("voice.repeat")}
        </Button>

        <Button
          className="gyansetu-button gyansetu-button-secondary"
          onClick={onHelp}
          aria-label={t("home.voiceHelp")}
          data-testid="button-help"
        >
          <CircleHelp className="mr-2 h-4 w-4" aria-hidden="true" />
          {t("voice.help")}
        </Button>

        <Button
          className="gyansetu-button gyansetu-button-secondary"
          onClick={() => setLocation("/profile")}
          aria-label={t("voice.audioSettings")}
          data-testid="button-audio-settings"
        >
          <Volume2 className="mr-2 h-4 w-4" aria-hidden="true" />
          {t("voice.audioSettings")}
        </Button>
      </div>
    </section>
  );
}
