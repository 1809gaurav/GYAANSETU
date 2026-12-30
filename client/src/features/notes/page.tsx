import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTTS } from "@/hooks/use-tts";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, Play, Search, Volume2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { extractPdfText } from "@/lib/pdf-notes";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";

const SUBJECTS = [
  { id: "quant", title: "Quantitative Aptitude" },
  { id: "reasoning", title: "Reasoning" },
  { id: "english", title: "English" },
  { id: "general-awareness", title: "General Awareness" },
] as const;

type SubjectId = (typeof SUBJECTS)[number]["id"];

type Note = {
  id: string;
  subject: SubjectId;
  title: string;
  fileName: string;
  url: string;
  type: "text" | "pdf";
  content?: string;
};

const textContentFiles = import.meta.glob<string>(
  "../../../../content/notes/**/*.{md,txt}",
  { eager: true, query: "?raw", import: "default" },
);
const textUrlFiles = import.meta.glob<string>(
  "../../../../content/notes/**/*.{md,txt}",
  { eager: true, query: "?url", import: "default" },
);
const pdfUrlFiles = import.meta.glob<string>(
  "../../../../content/notes/**/*.pdf",
  { eager: true, query: "?url", import: "default" },
);

function getSubjectId(filePath: string): SubjectId | null {
  const parts = filePath.split("/");
  const subjectId = parts[parts.lastIndexOf("notes") + 1];
  return SUBJECTS.find((subject) => subject.id === subjectId)?.id ?? null;
}

function makeNote(
  filePath: string,
  url: string | undefined,
  type: Note["type"],
  content?: string,
): Note | null {
  const subject = getSubjectId(filePath);
  const fileName = filePath.split("/").pop();
  if (!subject || !url || !fileName) return null;

  const extensionIndex = fileName.lastIndexOf(".");
  return {
    id: filePath,
    subject,
    title: extensionIndex === -1 ? fileName : fileName.slice(0, extensionIndex),
    fileName,
    url,
    type,
    ...(content === undefined ? {} : { content }),
  };
}

const TEXT_NOTES = Object.entries(textContentFiles).flatMap(
  ([filePath, content]) => {
    const note = makeNote(filePath, textUrlFiles[filePath], "text", content);
    return note ? [note] : [];
  },
);
const PDF_NOTES = Object.entries(pdfUrlFiles).flatMap(([filePath, url]) => {
  const note = makeNote(filePath, url, "pdf");
  return note ? [note] : [];
});
const NOTES = [...TEXT_NOTES, ...PDF_NOTES];

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The file could not be read.";
}

export default function Notes() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | null>(
    null,
  );
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [pdfText, setPdfText] = useState<Record<string, string>>({});
  const [pdfErrors, setPdfErrors] = useState<Record<string, string>>({});
  const [isIndexingPdfs, setIsIndexingPdfs] = useState(false);
  const [isOpeningPdf, setIsOpeningPdf] = useState(false);
  const pdfIndexTask = useRef<Promise<void> | null>(null);
  const { language } = useLanguage();
  const t = useTranslation();
  const { speak, stop } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
  const subjectLabels = useMemo<Record<SubjectId, string>>(
    () => ({
      quant: t("quiz.category.quant"),
      reasoning: t("quiz.category.reasoning"),
      english: t("quiz.category.english"),
      "general-awareness": t("quiz.category.generalAwareness"),
    }),
    [t],
  );

  const indexPdfNotes = () => {
    if (!pdfIndexTask.current && PDF_NOTES.length > 0) {
      setIsIndexingPdfs(true);
      pdfIndexTask.current = Promise.all(
        PDF_NOTES.map(async (note) => {
          try {
            return { id: note.id, text: await extractPdfText(note.url) };
          } catch (error) {
            return { id: note.id, error: getErrorMessage(error) };
          }
        }),
      )
        .then((results) => {
          const extracted: Record<string, string> = {};
          const errors: Record<string, string> = {};
          results.forEach((result) => {
            if ("text" in result && typeof result.text === "string") {
              extracted[result.id] = result.text;
            } else if ("error" in result) {
              errors[result.id] = result.error;
            }
          });
          setPdfText(extracted);
          setPdfErrors(errors);
        })
        .finally(() => setIsIndexingPdfs(false));
    }
    return pdfIndexTask.current;
  };

  const handleOpenNote = useCallback(
    async (note: Note) => {
      stop();
      setSelectedNote(note);
      setIsOpeningPdf(note.type === "pdf" && pdfText[note.id] === undefined);
      if (note.type !== "pdf" || pdfText[note.id] !== undefined) return;

      try {
        const content = await extractPdfText(note.url);
        setPdfText((current) => ({ ...current, [note.id]: content }));
        setPdfErrors((current) => {
          const next = { ...current };
          delete next[note.id];
          return next;
        });
      } catch (error) {
        setPdfErrors((current) => ({
          ...current,
          [note.id]: getErrorMessage(error),
        }));
      } finally {
        setIsOpeningPdf(false);
      }
    },
    [pdfText, stop],
  );

  const query = searchQuery.trim().toLowerCase();
  const visibleNotes = NOTES.filter((note) => {
    if (selectedSubject && note.subject !== selectedSubject) return false;
    if (!query) return true;
    const content =
      note.type === "text" ? (note.content ?? "") : (pdfText[note.id] ?? "");
    return `${note.title}\n${content}`.toLowerCase().includes(query);
  });
  const subjectsToShow = SUBJECTS.filter(
    (subject) =>
      !selectedSubject || query.length > 0 || subject.id === selectedSubject,
  );
  const selectedSubjectTitle = selectedSubject
    ? subjectLabels[selectedSubject]
    : undefined;
  const selectedPdfText =
    selectedNote?.type === "pdf" ? pdfText[selectedNote.id] : undefined;
  const selectedContent =
    selectedNote?.type === "text" ? selectedNote.content : selectedPdfText;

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
        speak(
          selectedSubject
            ? visibleNotes.map((note) => note.title).join(". ") ||
                "No notes are available."
            : SUBJECTS.map((subject) => subjectLabels[subject.id]).join(". "),
          selectedSubject ? "english" : language,
        );
        continue;
      }

      const subjectAliases: Readonly<Record<string, SubjectId>> = {
        quant: "quant",
        maths: "quant",
        math: "quant",
        गणित: "quant",
        reasoning: "reasoning",
        रीज़निंग: "reasoning",
        english: "english",
        अंग्रेज़ी: "english",
        "general awareness": "general-awareness",
        gk: "general-awareness",
        "सामान्य ज्ञान": "general-awareness",
      };
      const subject = subjectAliases[command];
      if (subject) {
        setSelectedSubject(subject);
        setSelectedNote(null);
        speak(subjectLabels[subject], "english");
        continue;
      }

      const openMatch = command.match(
        /^(?:open note|नोट)\s+(.+?)(?:\s+खोलो)?$/,
      );
      if (openMatch) {
        const query = openMatch[1]?.toLowerCase();
        const index = Number.parseInt(query ?? "", 10);
        const note =
          Number.isInteger(index) && index > 0
            ? visibleNotes[index - 1]
            : visibleNotes.find((candidate) =>
                candidate.title.toLowerCase().includes(query ?? ""),
              );
        if (note) {
          void handleOpenNote(note);
          speak(t("notes.open", { title: note.title }), language);
        } else speak(t("notes.notFound"), language);
        continue;
      }

      if (command === "read" || command === "पढ़ो") {
        if (selectedNote && selectedContent?.trim()) {
          speak(`${selectedNote.title}. ${selectedContent}`, "english");
        } else {
          speak(
            visibleNotes.map((note) => note.title).join(". ") ||
              t("notes.noneFound"),
            "english",
          );
        }
        continue;
      }

      if (command === "next" || command === "अगला" || command === "next note") {
        const index = visibleNotes.findIndex(
          (note) => note.id === selectedNote?.id,
        );
        const nextNote = visibleNotes[index + 1];
        if (nextNote) {
          void handleOpenNote(nextNote);
          speak(t("notes.open", { title: nextNote.title }), language);
        } else speak(t("notes.notFound"), language);
        continue;
      }

      if (
        command === "previous" ||
        command === "पिछला" ||
        command === "previous note"
      ) {
        const index = visibleNotes.findIndex(
          (note) => note.id === selectedNote?.id,
        );
        const previousNote = visibleNotes[index - 1];
        if (previousNote) {
          void handleOpenNote(previousNote);
          speak(t("notes.open", { title: previousNote.title }), language);
        } else speak(t("notes.notFound"), language);
        continue;
      }

      if (command === "download" || command === "डाउनलोड") {
        const downloadLink = document.querySelector<HTMLAnchorElement>(
          '[data-testid="button-download-note"] a',
        );
        if (downloadLink) {
          downloadLink.click();
          speak(
            t("notes.download", { title: selectedNote?.title ?? "" }),
            language,
          );
        } else {
          speak(t("notes.downloadDisabled"), language);
        }
        continue;
      }

      if (command === "close" || command === "बंद करें") {
        if (selectedNote) {
          stop();
          setSelectedNote(null);
        } else if (selectedSubject) setSelectedSubject(null);
        else speak(t("common.commandUnavailable"), language);
      }
    }
  }, [
    consumeRecognitionResult,
    handleOpenNote,
    language,
    recognitionResults,
    selectedContent,
    selectedNote,
    selectedSubject,
    speak,
    stop,
    subjectLabels,
    t,
    visibleNotes,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-4 py-6 space-y-6 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-2">
          <h1 className="text-2xl font-bold">{t("notes.title")}</h1>
          <div className="flex gap-2">
            {selectedNote ? (
              <Button
                size="icon"
                variant="outline"
                asChild
                data-testid="button-download-note"
              >
                <a
                  href={selectedNote.url}
                  download={selectedNote.fileName}
                  aria-label={t("notes.download", {
                    title: selectedNote.title,
                  })}
                >
                  <Download className="h-5 w-5" />
                </a>
              </Button>
            ) : (
              <Button
                size="icon"
                variant="outline"
                disabled
                aria-label={t("notes.downloadDisabled")}
                data-testid="button-download-note"
              >
                <Download className="h-5 w-5" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() => speak(t("notes.description"), language)}
              aria-label={t("notes.readDescription")}
              data-testid="button-speak-notes-desc"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="relative px-2">
          <Search className="absolute left-5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("notes.search")}
            className="pl-10"
            value={searchQuery}
            onChange={(e) => {
              const nextQuery = e.target.value;
              setSearchQuery(nextQuery);
              if (nextQuery.trim()) void indexPdfNotes();
            }}
            data-testid="input-search-notes"
          />
        </div>

        <ScrollArea className="flex-1 px-2">
          <div className="space-y-6 pb-20">
            {selectedNote ? (
              <div className="space-y-3">
                <Button
                  variant="ghost"
                  onClick={() => {
                    stop();
                    setSelectedNote(null);
                  }}
                  data-testid="button-back-to-topics"
                >
                  {t("notes.backTopics")}
                </Button>
                <Card>
                  <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between gap-2">
                    <CardTitle className="text-md font-semibold">
                      {selectedNote.title}
                    </CardTitle>
                    {selectedContent?.trim() ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() =>
                          speak(
                            `${selectedNote.title}. ${selectedContent}`,
                            "english",
                          )
                        }
                        aria-label={t("notes.read", {
                          title: selectedNote.title,
                        })}
                        data-testid="button-read-open-note"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    {isOpeningPdf ? (
                      <p role="status">{t("notes.pdfOpening")}</p>
                    ) : pdfErrors[selectedNote.id] ? (
                      <p role="alert">
                        {language === "hindi"
                          ? t("notes.pdfReadErrorHindi", {
                              file: selectedNote.fileName,
                            })
                          : t("notes.pdfReadError", {
                              file: selectedNote.fileName,
                              error: pdfErrors[selectedNote.id],
                            })}
                      </p>
                    ) : selectedNote.type === "pdf" &&
                      selectedContent?.trim() === "" ? (
                      <p role="status">
                        {t("notes.pdfNoText", { file: selectedNote.fileName })}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {selectedContent}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : (
              <>
                {(selectedSubject || query) && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      stop();
                      setSelectedSubject(null);
                      setSearchQuery("");
                    }}
                    data-testid="button-back-to-subjects"
                  >
                    {t("notes.backSubjects")}
                  </Button>
                )}
                {query ? (
                  <>
                    {isIndexingPdfs && (
                      <p role="status">{t("notes.searching")}</p>
                    )}
                    {Object.entries(pdfErrors).map(([id, error]) => {
                      const note = PDF_NOTES.find((item) => item.id === id);
                      return note ? (
                        <p role="alert" key={id}>
                          {language === "hindi"
                            ? t("notes.pdfSearchErrorHindi", {
                                file: note.fileName,
                              })
                            : t("notes.pdfSearchError", {
                                file: note.fileName,
                                error,
                              })}
                        </p>
                      ) : null;
                    })}
                    {visibleNotes.map((note) => (
                      <Card key={note.id} className="hover-elevate">
                        <CardHeader className="p-4 pb-2">
                          <CardTitle className="text-md font-semibold">
                            {note.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 pt-0">
                          <Button
                            variant="link"
                            className="h-auto p-0"
                            onClick={() => void handleOpenNote(note)}
                          >
                            {t("notes.open", { title: note.title })}
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </>
                ) : selectedSubject ? (
                  <div className="space-y-3">
                    <h2 className="text-lg font-bold text-primary border-l-4 border-primary pl-2 uppercase tracking-wide">
                      {selectedSubjectTitle}
                    </h2>
                    {visibleNotes.map((note) => (
                      <Card key={note.id} className="hover-elevate">
                        <CardHeader className="p-4 pb-2">
                          <CardTitle className="text-md font-semibold">
                            {note.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 pt-0">
                          <Button
                            variant="link"
                            className="h-auto p-0"
                            onClick={() => void handleOpenNote(note)}
                          >
                            {t("notes.open", { title: note.title })}
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                    {visibleNotes.length === 0 && (
                      <div className="text-center py-10 text-muted-foreground">
                        {t("notes.comingSoon")}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {subjectsToShow.map((subject) => {
                      const count = NOTES.filter(
                        (note) => note.subject === subject.id,
                      ).length;
                      return (
                        <Card key={subject.id} className="hover-elevate">
                          <CardHeader className="p-4 pb-2">
                            <CardTitle className="text-md font-semibold">
                              {subjectLabels[subject.id]}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 pt-0">
                            {count > 0 ? (
                              <Button
                                variant="link"
                                className="h-auto p-0"
                                onClick={() => setSelectedSubject(subject.id)}
                              >
                                {t(
                                  count === 1
                                    ? "notes.topicSingular"
                                    : "notes.topic",
                                  { count },
                                )}
                              </Button>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                {t("notes.comingSoon")}
                              </p>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            {!selectedNote &&
              query.length > 0 &&
              !isIndexingPdfs &&
              visibleNotes.length === 0 && (
                <div className="text-center py-10 text-muted-foreground">
                  {t("notes.noneFound")}
                </div>
              )}
          </div>
        </ScrollArea>
      </main>

      <BottomNavigation currentPage="notes" />
    </div>
  );
}
