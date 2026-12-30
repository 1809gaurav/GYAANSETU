import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { useAuth } from "@/hooks/use-auth";
import { isNewRecognitionResult } from "@/lib/voice-results";
import {
  askGyanSarthi,
  GYANSARTHI_RETRY_MESSAGE,
  GYANSARTHI_SIGN_IN_MESSAGE,
} from "@/lib/gyansarthi";
import { Bot, Mic, MicOff, RotateCcw, Send, Square } from "lucide-react";

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

export default function GyanSarthiPage() {
  const { language } = useLanguage();
  const { user, loading, authenticatedFetch } = useAuth();
  const [, setLocation] = useLocation();
  const { speak, stop, isSpeaking } = useTTS();
  const {
    isListening,
    recognitionResult,
    error: speechError,
    startListening,
    stopListening,
    isSupported,
  } = useSpeechRecognition(language, { enableGlobalShortcuts: false });
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestReply, setLatestReply] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const messageId = useRef(0);
  const lastProcessedResultId = useRef<number | null>(null);
  const guestMessageAnnounced = useRef(false);
  const title = language === "hindi" ? "ज्ञान सारथी" : "GyanSarthi";

  useEffect(() => {
    if (loading) return;
    if (user) {
      guestMessageAnnounced.current = false;
      return;
    }
    if (guestMessageAnnounced.current) return;

    guestMessageAnnounced.current = true;
    speak(GYANSARTHI_SIGN_IN_MESSAGE, "english");
  }, [loading, speak, user]);

  useEffect(() => {
    if (
      !recognitionResult ||
      !isNewRecognitionResult(
        lastProcessedResultId.current,
        recognitionResult.id,
      )
    ) {
      return;
    }
    lastProcessedResultId.current = recognitionResult.id;
    setDraft((current) =>
      current.trim()
        ? `${current.trimEnd()} ${recognitionResult.transcript}`
        : recognitionResult.transcript,
    );
  }, [recognitionResult]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || isSubmitting) return;

    if (!user) {
      setLatestReply(GYANSARTHI_SIGN_IN_MESSAGE);
      speak(GYANSARTHI_SIGN_IN_MESSAGE, "english");
      return;
    }

    const userMessage: ChatMessage = {
      id: ++messageId.current,
      role: "user",
      content: question,
    };
    setMessages((current) => [...current, userMessage]);
    setDraft("");
    setIsSubmitting(true);

    try {
      const reply = await askGyanSarthi(question, language, authenticatedFetch);
      setMessages((current) => [
        ...current,
        { id: ++messageId.current, role: "assistant", content: reply },
      ]);
      setLatestReply(reply);
      speak(reply, language);
    } catch (error) {
      const reply =
        error instanceof Error && error.message === GYANSARTHI_SIGN_IN_MESSAGE
          ? GYANSARTHI_SIGN_IN_MESSAGE
          : GYANSARTHI_RETRY_MESSAGE;
      setMessages((current) => [
        ...current,
        { id: ++messageId.current, role: "assistant", content: reply },
      ]);
      setLatestReply(reply);
      speak(reply, "english");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleMicrophone = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 space-y-6 overflow-y-auto px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-bold">{title}</h1>
        <Card className="gyansetu-card flex min-h-[55vh] flex-col">
          <CardContent className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
            {!loading && !user ? (
              <div
                className="rounded-md border border-border bg-muted/50 p-3 text-sm"
                role="status"
                aria-live="polite"
              >
                <p>{GYANSARTHI_SIGN_IN_MESSAGE}</p>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => setLocation("/login")}
                >
                  Sign in
                </Button>
              </div>
            ) : null}
            <div
              className="min-h-[30vh] flex-1 space-y-3 overflow-y-auto rounded-md border border-border p-4"
              role="log"
              aria-label={`${title} conversation`}
              aria-live="polite"
              aria-relevant="additions"
              data-testid="gyansarthi-conversation"
            >
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Ask a question by typing or using the microphone.
                </p>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`max-w-[90%] rounded-lg p-3 ${
                      message.role === "user"
                        ? "ml-auto bg-primary/10"
                        : "mr-auto bg-muted"
                    }`}
                  >
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      {message.role === "user" ? "You" : title}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {message.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {speechError ? (
              <p role="alert" className="text-sm text-destructive">
                Voice input error: {speechError}
              </p>
            ) : null}

            <form className="space-y-3" onSubmit={handleSubmit}>
              <Textarea
                aria-label="Message to GyanSarthi"
                placeholder="Ask GyanSarthi"
                maxLength={1000}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                data-testid="gyansarthi-input"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  disabled={!draft.trim() || isSubmitting || loading}
                  data-testid="gyansarthi-send"
                >
                  <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                  {isSubmitting ? "Sending..." : "Send"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleMicrophone}
                  disabled={!isSupported}
                  aria-label={
                    isListening ? "Stop voice input" : "Start voice input"
                  }
                  aria-pressed={isListening}
                  data-testid="gyansarthi-microphone"
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={stop}
                  disabled={!isSpeaking}
                  data-testid="gyansarthi-stop"
                >
                  <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                  Stop
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => speak(latestReply, language)}
                  disabled={!latestReply}
                  data-testid="gyansarthi-replay"
                >
                  <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Replay
                </Button>
              </div>
            </form>
            <p className="text-xs text-muted-foreground">
              AI answers can be wrong. Do not share personal information. Gemini
              free-tier prompts may be used by Google to improve its products.
              GyanSetu stores daily usage counts only.
            </p>
            <p className="sr-only" aria-live="polite">
              <Bot aria-hidden="true" />
              {isListening ? "Listening for your message" : ""}
            </p>
          </CardContent>
        </Card>
      </main>
      <BottomNavigation currentPage="gyansarthi" />
    </div>
  );
}
