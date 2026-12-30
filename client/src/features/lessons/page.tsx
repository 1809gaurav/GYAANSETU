import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useTTS } from "@/hooks/use-tts";
import { useLanguage } from "@/hooks/use-language";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink, ListVideo } from "lucide-react";
import { VIDEO_PLAYLISTS } from "./playlists";

export default function Lessons() {
  const { language } = useLanguage();
  const { speak } = useTTS();

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6 overflow-y-auto">
        <h1 className="text-2xl font-bold">
          {language === "english" ? "Video Lessons" : "वीडियो पाठ"}
        </h1>

        <div className="grid grid-cols-1 gap-4">
          {VIDEO_PLAYLISTS.map((playlist) =>
            playlist.url ? (
              <a
                key={playlist.id}
                href={playlist.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${playlist.title}. Opens YouTube in a new tab`}
                onClick={() =>
                  speak(
                    language === "english"
                      ? `Opening ${playlist.title} on YouTube in a new tab.`
                      : `यूट्यूब पर ${playlist.title} नई टैब में खोल रहा हूँ।`,
                    language,
                  )
                }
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
                        {playlist.title}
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
                    Coming soon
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
