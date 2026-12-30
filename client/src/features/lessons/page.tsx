import { useCallback, useEffect, useMemo } from "react";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useTTS } from "@/hooks/use-tts";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink, ListVideo } from "lucide-react";
import { VIDEO_PLAYLISTS } from "./playlists";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";

export default function Lessons() {
  const { language } = useLanguage();
  const t = useTranslation();
  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const labels = useMemo(
    () => ({
      maths: t("videos.maths"),
      gk: t("videos.gk"),
      english: t("videos.english"),
      reasoning: t("videos.reasoning"),
    }),
    [t],
  );
  const openPlaylist = useCallback(
    (id: (typeof VIDEO_PLAYLISTS)[number]["id"]) => {
      const playlist = VIDEO_PLAYLISTS.find((item) => item.id === id);
      if (!playlist?.url) {
        speak(t("common.commandUnavailable"), language);
        return;
      }
      const opened = window.open(playlist.url, "_blank");
      if (opened) opened.opener = null;
      speak(
        opened
          ? t("videos.opening", { title: labels[id] })
          : t("videos.openBlocked"),
        language,
      );
    },
    [labels, language, speak, t],
  );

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
      if (command === "list" || command === "सूची") {
        speak(t("videos.list"), language);
        continue;
      }
      const playCommand = command.match(
        /^(?:play\s+)?(maths|math|गणित|gk|general awareness|सामान्य ज्ञान|english|अंग्रेज़ी)(?:\s+चलाओ)?$/,
      );
      if (playCommand) {
        const subject = playCommand[1];
        const id =
          subject === "maths" || subject === "math" || subject === "गणित"
            ? "maths"
            : subject === "english" || subject === "अंग्रेज़ी"
              ? "english"
              : "gk";
        openPlaylist(id);
      }
    }
  }, [
    consumeRecognitionResult,
    language,
    recognitionResults,
    openPlaylist,
    speak,
    t,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6 overflow-y-auto">
        <h1 className="text-2xl font-bold">{t("videos.title")}</h1>

        <div className="grid grid-cols-1 gap-4">
          {VIDEO_PLAYLISTS.map((playlist) =>
            playlist.url ? (
              <a
                key={playlist.id}
                href={playlist.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("videos.opensYouTube", {
                  title: labels[playlist.id],
                })}
                onClick={(event) => {
                  event.preventDefault();
                  openPlaylist(playlist.id);
                }}
                className="block rounded-lg focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                data-testid={`playlist-${playlist.id}`}
              >
                <Card className="gyansetu-card h-full overflow-hidden hover-elevate">
                  <CardContent className="flex items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-3">
                      <ListVideo
                        className="h-6 w-6 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <h2 className="font-semibold text-base leading-tight">
                        {labels[playlist.id]}
                      </h2>
                    </div>
                    <ExternalLink
                      className="h-5 w-5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </CardContent>
                </Card>
              </a>
            ) : (
              <Card
                key={playlist.id}
                className="gyansetu-card overflow-hidden"
                data-testid={`playlist-${playlist.id}-coming-soon`}
              >
                <CardContent className="flex items-center justify-between gap-4 p-5">
                  <div className="flex items-center gap-3">
                    <ListVideo
                      className="h-6 w-6 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <h2 className="font-semibold text-base leading-tight">
                      {playlist.title}
                    </h2>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {t("notes.comingSoon")}
                  </span>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      </main>

      <BottomNavigation currentPage="lessons" />
    </div>
  );
}
