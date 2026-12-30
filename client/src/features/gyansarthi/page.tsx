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
import {
  getVoiceNavigationPath,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import {
  askGyanSarthi,
  getGyanSarthiRetryMessage,
  getGyanSarthiSignInMessage,
} from "@/lib/gyansarthi";
import { getGyanSarthiVoiceCommand } from "@/lib/gyansarthi-voice";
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
    recognitionResults,
    error: speechError,
    isSupported,
    consumeRecognitionResult,
    toggleListening,
  } = useSpeechRecognition();
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestReply, setLatestReply] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const messageId = useRef(0);
  const isSubmittingRef = useRef(false);
  const isHindi = language === "hindi";
  const title = language === "hindi" ? "ज्ञान सारथी" : "GyanSarthi";
  const signInMessage = getGyanSarthiSignInMessage(language);
  const retryMessage = getGyanSarthiRetryMessage(language);

  const submitQuestion = async (value: string) => {
    const question = value.trim();
    if (!question || isSubmittingRef.current) return;

    if (!user) {
      setLatestReply(signInMessage);
      speak(signInMessage, language);
      return;
    }

    const userMessage: ChatMessage = {
      id: ++messageId.current,
      role: "user",
      content: question,
    };
    setMessages((current) => [...current, userMessage]);
    setDraft("");
    isSubmittingRef.current = true;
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
        error instanceof Error && error.message === signInMessage
          ? signInMessage
          : retryMessage;
      setMessages((current) => [
        ...current,
        { id: ++messageId.current, role: "assistant", content: reply },
      ]);
      setLatestReply(reply);
      speak(reply, language);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    for (const result of recognitionResults) {
      if (!consumeRecognitionResult(result.id)) continue;
      if (
        getVoiceNavigationPath(result.transcript) ||
        isStopListeningCommand(result.transcript)
      ) {
        continue;
      }
      const command = getGyanSarthiVoiceCommand(result.transcript, language);
      if (command) {
        switch (command) {
          case "send":
            void submitQuestion(draft);
            break;
          case "stop":
            stop();
            break;
          case "replay":
            if (latestReply) speak(latestReply, language);
            break;
          case "clear":
            setDraft("");
            setMessages([]);
            setLatestReply("");
            break;
          case "home":
            setLocation("/");
            break;
        }
        continue;
      }
      setDraft((current) =>
        current.trim()
          ? `${current.trimEnd()} ${result.transcript}`
          : result.transcript,
      );
    }
  }, [
    consumeRecognitionResult,
    draft,
    language,
    latestReply,
    recognitionResults,
    setLocation,
    speak,
    stop,
    submitQuestion,
  ]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitQuestion(draft);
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
                <p>{signInMessage}</p>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => setLocation("/login")}
                >
                  {isHindi ? "साइन इन करें" : "Sign in"}
                </Button>
              </div>
            ) : null}
            <div
              className="min-h-[30vh] flex-1 space-y-3 overflow-y-auto rounded-md border border-border p-4"
              role="log"
              aria-label={isHindi ? `${title} बातचीत` : `${title} conversation`}
              aria-live="polite"
              aria-relevant="additions"
              data-testid="gyansarthi-conversation"
            >
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {isHindi
                    ? "अपना प्रश्न लिखें या माइक्रोफ़ोन से बोलें।"
                    : "Ask a question by typing or using the microphone."}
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
                      {message.role === "user"
                        ? isHindi
                          ? "आप"
                          : "You"
                        : title}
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
                {isHindi ? "आवाज़ इनपुट में त्रुटि: " : "Voice input error: "}
                {speechError}
              </p>
            ) : null}

            <form className="space-y-3" onSubmit={handleSubmit}>
              <Textarea
                aria-label={
                  isHindi ? "ज्ञान सारथी को संदेश" : "Message to GyanSarthi"
                }
                placeholder={isHindi ? "अपना प्रश्न पूछें" : "Ask GyanSarthi"}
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
                  {isSubmitting
                    ? isHindi
                      ? "भेजा जा रहा है..."
                      : "Sending..."
                    : isHindi
                      ? "भेजें"
                      : "Send"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleListening}
                  disabled={!isSupported}
                  aria-label={
                    isListening
                      ? isHindi
                        ? "आवाज़ इनपुट रोकें"
                        : "Stop voice input"
                      : isHindi
                        ? "आवाज़ इनपुट शुरू करें"
                        : "Start voice input"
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
                  {isHindi ? "रोकें" : "Stop"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => speak(latestReply, language)}
                  disabled={!latestReply}
                  data-testid="gyansarthi-replay"
                >
                  <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                  {isHindi ? "दोबारा सुनाएँ" : "Replay"}
                </Button>
              </div>
            </form>
            <p className="sr-only" aria-live="polite">
              <Bot aria-hidden="true" />
              {isListening
                ? isHindi
                  ? "आपका संदेश सुन रहा है"
                  : "Listening for your message"
                : ""}
            </p>
          </CardContent>
        </Card>
      </main>
      <BottomNavigation currentPage="gyansarthi" />
    </div>
  );
}
