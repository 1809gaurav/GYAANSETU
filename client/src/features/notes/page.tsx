import { useRef, useState } from "react";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTTS } from "@/hooks/use-tts";
import { useLanguage } from "@/hooks/use-language";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, Play, Search, Volume2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { extractPdfText } from "@/lib/pdf-notes";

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
  const { speak } = useTTS();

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

  const handleOpenNote = async (note: Note) => {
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
  };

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
  const selectedSubjectTitle = SUBJECTS.find(
    (subject) => subject.id === selectedSubject,
  )?.title;
  const selectedPdfText =
    selectedNote?.type === "pdf" ? pdfText[selectedNote.id] : undefined;
  const selectedContent =
    selectedNote?.type === "text" ? selectedNote.content : selectedPdfText;

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-4 py-6 space-y-6 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-2">
          <h1 className="text-2xl font-bold">Study Notes</h1>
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
                  aria-label={`Download ${selectedNote.title}`}
                >
                  <Download className="h-5 w-5" />
                </a>
              </Button>
            ) : (
              <Button
                size="icon"
                variant="outline"
                disabled
                aria-label="Open a note to download it"
                data-testid="button-download-note"
              >
                <Download className="h-5 w-5" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() =>
                speak(
                  "Study Notes page. Browse notes by subject, search, or open a note.",
                  language,
                )
              }
              aria-label="Read study notes description aloud"
              data-testid="button-speak-notes-desc"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="relative px-2">
          <Search className="absolute left-5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search notes..."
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
                  onClick={() => setSelectedNote(null)}
                  data-testid="button-back-to-topics"
                >
                  Back to topics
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
                            language,
                          )
                        }
                        aria-label={`Read ${selectedNote.title} aloud`}
                        data-testid="button-read-open-note"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    {isOpeningPdf ? (
                      <p role="status">Opening PDF note...</p>
                    ) : pdfErrors[selectedNote.id] ? (
                      <p role="alert">
                        Could not read {selectedNote.fileName}:{" "}
                        {pdfErrors[selectedNote.id]}
                      </p>
                    ) : selectedNote.type === "pdf" &&
                      selectedContent?.trim() === "" ? (
                      <p role="status">
                        {selectedNote.fileName} has no selectable text. You can
                        still download the original PDF.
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
                      setSelectedSubject(null);
                      setSearchQuery("");
                    }}
                    data-testid="button-back-to-subjects"
                  >
                    Back to subjects
                  </Button>
                )}
                {query ? (
                  <>
                    {isIndexingPdfs && (
                      <p role="status">Searching PDF notes...</p>
                    )}
                    {Object.entries(pdfErrors).map(([id, error]) => {
                      const note = PDF_NOTES.find((item) => item.id === id);
                      return note ? (
                        <p role="alert" key={id}>
                          Could not search {note.fileName}: {error}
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
                            Open {note.title}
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
                            Open {note.title}
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                    {visibleNotes.length === 0 && (
                      <div className="text-center py-10 text-muted-foreground">
                        Coming soon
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
                              {subject.title}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4 pt-0">
                            {count > 0 ? (
                              <Button
                                variant="link"
                                className="h-auto p-0"
                                onClick={() => setSelectedSubject(subject.id)}
                              >
                                {count} {count === 1 ? "topic" : "topics"}
                              </Button>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                Coming soon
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
                  No notes found matching your search.
                </div>
              )}
          </div>
        </ScrollArea>
      </main>

      <BottomNavigation currentPage="notes" />
    </div>
  );
}
