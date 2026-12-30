import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, Square, Volume2 } from "lucide-react";
import BottomNavigation from "@/components/layout/bottom-navigation";
import TricolorHeader from "@/components/layout/tricolor-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/hooks/use-language";
import { useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import { getSlideText } from "./exam-guide-schema";
import { EXAM_GUIDE } from "./exam-guide-data";

function formatLastChecked(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

export default function Schedules() {
  const { language } = useLanguage();
  const t = useTranslation();
  const { isSpeaking, isSupported, speak, stop } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const locale = language === "hindi" ? "hi" : "en";
  const selectedExam = EXAM_GUIDE.exams.find(
    (exam) => exam.id === selectedExamId,
  );
  const currentSlide = selectedExam?.slides[slideIndex];
  const slidePosition = selectedExam
    ? t("guide.slidePosition", {
        current: slideIndex + 1,
        total: selectedExam.slides.length,
      })
    : "";

  const goToSlide = useCallback(
    (index: number) => {
      if (!selectedExam) return;
      const nextIndex = Math.max(
        0,
        Math.min(index, selectedExam.slides.length - 1),
      );
      if (nextIndex === slideIndex) return;
      stop();
      setSlideIndex(nextIndex);
    },
    [selectedExam, slideIndex, stop],
  );

  useEffect(() => {
    if (!selectedExam) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToSlide(slideIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goToSlide(slideIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToSlide, selectedExam, slideIndex]);

  useEffect(() => () => stop(), [stop]);

  const openExam = (examId: string) => {
    stop();
    setSlideIndex(0);
    setSelectedExamId(examId);
  };

  const returnToExams = () => {
    stop();
    setSelectedExamId(null);
    setSlideIndex(0);
  };

  const readAllSlides = () => {
    if (!selectedExam) return;
    speak(
      selectedExam.slides
        .map((slide) => getSlideText(slide, language))
        .join("\n\n"),
      language,
    );
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return;
    goToSlide(slideIndex + (deltaX < 0 ? 1 : -1));
  };

  const speakCurrentContent = () => {
    const text =
      selectedExam && currentSlide
        ? getSlideText(currentSlide, language)
        : EXAM_GUIDE.exams.map((exam) => exam.name).join(". ");
    speak(text, language);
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
      const examAlias = command.match(
        /^(?:open\s+|खोलो\s+)?(cgl|chsl|mts|सीजीएल|सीएचएसएल|एमटीएस)(?:\s+खोलो)?$/,
      );
      if (examAlias) {
        const exam = EXAM_GUIDE.exams.find((item) =>
          new RegExp(
            examAlias[1] === "cgl" || examAlias[1] === "सीजीएल"
              ? "cgl"
              : examAlias[1] === "chsl" || examAlias[1] === "सीएचएसएल"
                ? "chsl"
                : "mts",
            "i",
          ).test(item.id),
        );
        if (exam) {
          openExam(exam.id);
          speak(exam.name, language);
        }
        continue;
      }

      if (
        command === "all exams" ||
        command === "सभी परीक्षा" ||
        command === "सभी परीक्षाएँ"
      ) {
        returnToExams();
        speak(EXAM_GUIDE.exams.map((exam) => exam.name).join(". "), language);
        continue;
      }
      if (command === "next" || command === "अगला") {
        if (!selectedExam || slideIndex >= selectedExam.slides.length - 1) {
          speak(t("common.commandUnavailable"), language);
          continue;
        }
        goToSlide(slideIndex + 1);
        continue;
      }
      if (command === "previous" || command === "पिछला") {
        if (!selectedExam || slideIndex === 0) {
          speak(t("common.commandUnavailable"), language);
          continue;
        }
        goToSlide(slideIndex - 1);
        continue;
      }
      if (command === "read all" || command === "सब पढ़ो") {
        readAllSlides();
        continue;
      }
      if (command === "read" || command === "पढ़ो") {
        speakCurrentContent();
        continue;
      }
      const slideMatch = command.match(/^(?:slide|स्लाइड)\s+(\d+)$/);
      if (slideMatch) {
        goToSlide(Number(slideMatch[1]) - 1);
        continue;
      }
      if (command === "official website" || command === "आधिकारिक वेबसाइट") {
        const opened = window.open(EXAM_GUIDE.officialSite, "_blank");
        if (opened) opened.opener = null;
        speak(
          opened ? t("guide.websiteOpened") : t("guide.openBlocked"),
          language,
        );
      }
    }
  }, [
    consumeRecognitionResult,
    goToSlide,
    language,
    openExam,
    readAllSlides,
    recognitionResults,
    returnToExams,
    slideIndex,
    speak,
    speakCurrentContent,
    t,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-4 py-6 space-y-6 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-2">
          <h1 className="text-2xl font-bold">{t("guide.title")}</h1>
          <Button
            size="icon"
            variant="ghost"
            onClick={speakCurrentContent}
            aria-label={t("guide.readCurrent")}
            data-testid="button-speak-schedules-desc"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="px-2 text-sm text-muted-foreground">
          <p>
            {t("guide.lastChecked", {
              date: formatLastChecked(EXAM_GUIDE.lastChecked),
            })}
          </p>
          <a
            className="text-primary underline underline-offset-4"
            href={EXAM_GUIDE.officialSite}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("guide.openOfficial")}
          >
            ssc.gov.in
          </a>
        </div>

        <ScrollArea className="flex-1 px-2">
          <div className="space-y-4 pb-20">
            {selectedExam ? (
              <>
                <Button
                  variant="ghost"
                  onClick={returnToExams}
                  data-testid="button-back-to-exams"
                >
                  <ChevronLeft aria-hidden="true" />
                  {t("guide.allExams")}
                </Button>

                <Card className="overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between gap-3 bg-muted/30 p-4 pb-3">
                    <CardTitle className="text-lg font-bold">
                      {selectedExam.name}
                    </CardTitle>
                    <p
                      className="text-sm font-medium text-muted-foreground"
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                      data-testid="exam-guide-slide-position"
                    >
                      {slidePosition}
                    </p>
                  </CardHeader>
                  {currentSlide && (
                    <CardContent className="space-y-5 p-4">
                      <article
                        lang={locale}
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                        data-testid="exam-guide-slide"
                      >
                        <h2 className="mb-3 text-lg font-semibold">
                          {currentSlide.title[locale]}
                        </h2>
                        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed">
                          {currentSlide.points[locale].map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                      </article>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button
                          variant="outline"
                          onClick={() => goToSlide(slideIndex - 1)}
                          disabled={slideIndex === 0}
                          data-testid="exam-guide-previous"
                        >
                          <ChevronLeft aria-hidden="true" />
                          {t("guide.previous")}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            speak(
                              getSlideText(currentSlide, language),
                              language,
                            )
                          }
                          disabled={!isSupported}
                          aria-label={t("guide.readSlide", {
                            exam: selectedExam.name,
                            position: slidePosition,
                          })}
                          data-testid="exam-guide-read-slide"
                        >
                          <Play aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => goToSlide(slideIndex + 1)}
                          disabled={
                            slideIndex === selectedExam.slides.length - 1
                          }
                          data-testid="exam-guide-next"
                        >
                          {t("guide.next")}
                          <ChevronRight aria-hidden="true" />
                        </Button>
                      </div>

                      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                        <Button
                          onClick={readAllSlides}
                          disabled={!isSupported}
                          data-testid="exam-guide-read-all"
                        >
                          <Play aria-hidden="true" />
                          {t("guide.readAll")}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={stop}
                          disabled={!isSpeaking}
                          data-testid="exam-guide-stop"
                        >
                          <Square aria-hidden="true" />
                          {t("guide.stop")}
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              </>
            ) : (
              <div className="space-y-4">
                {EXAM_GUIDE.exams.map((exam) => (
                  <Card key={exam.id} className="hover-elevate">
                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-lg font-bold">
                        {exam.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 p-4 pt-0">
                      <p className="text-sm text-muted-foreground">
                        {exam.slides[0].title[locale]}
                      </p>
                      <Button
                        onClick={() => openExam(exam.id)}
                        aria-label={t("guide.openExam", { exam: exam.name })}
                        data-testid={`exam-guide-open-${exam.id}`}
                      >
                        {t("guide.open")}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </ScrollArea>
      </main>

      <BottomNavigation currentPage="schedules" />
    </div>
  );
}
