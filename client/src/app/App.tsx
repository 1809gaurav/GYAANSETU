import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import Home from "@/features/home/page";
import Quiz from "@/features/quiz/page";
import QuizSelectionPage from "@/features/quiz/selection-page";
import QuizResultsPage from "@/features/quiz/results-page";
import Analytics from "@/features/analytics/page";
import Profile from "@/features/profile/page";
import Lessons from "@/features/lessons/page";
import Schedules from "@/features/schedules/page";
import GyanSarthi from "@/features/gyansarthi/page";
import NotFound from "@/app/pages/not-found";
import logoImage from "@/assets/education_app_logo_m_b3c4a4de.jpg";
import { LanguageProvider, useLanguage } from "@/hooks/use-language";
import { useStudyActivityTracker } from "@/hooks/use-study-activity";
import { AuthProvider } from "@/hooks/use-auth";
import {
  SpeechRecognitionProvider,
  useSpeechRecognition,
} from "@/hooks/use-speech";
import { TextToSpeechProvider } from "@/hooks/use-tts";
import { useTTS } from "@/hooks/use-tts";
import { useAuth } from "@/hooks/use-auth";
import {
  getPageAnnouncement,
  getVoiceNavigationPath,
  isStopListeningCommand,
  PageAnnouncementTracker,
} from "@/lib/voice-navigation";
import LoginPage from "@/features/auth/login-page";
import RegisterPage from "@/features/auth/register-page";

const Notes = lazy(() => import("@/features/notes/page"));

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [highContrast, setHighContrast] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const storedTheme = localStorage.getItem("gyansetu-theme") as
      "light" | "dark" | null;
    const storedContrast =
      localStorage.getItem("gyansetu-high-contrast") === "true";

    if (storedTheme) setTheme(storedTheme);
    setHighContrast(storedContrast);
  }, []);

  if (isLoading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-background z-[100]">
        <img
          src={logoImage}
          alt="GyanSetu Logo"
          className="w-32 h-32 rounded-2xl shadow-2xl animate-bounce mb-4"
        />
        <h1 className="text-2xl font-bold text-primary animate-pulse">
          GyanSetu
        </h1>
        <p className="text-muted-foreground mt-2">
          Empowering Offline Learning
        </p>
      </div>
    );
  }

  return (
    <div data-theme={theme} data-contrast={highContrast ? "high" : undefined}>
      {children}
    </div>
  );
}

function PageAnnouncement({ pathname }: { pathname: string }) {
  const { language } = useLanguage();
  const { user, loading } = useAuth();
  const { speak, stop } = useTTS();
  const trackerRef = useRef(new PageAnnouncementTracker());
  const languageRef = useRef(language);
  languageRef.current = language;

  useEffect(() => {
    if (pathname === "/gyansarthi" && loading) return;
    if (!trackerRef.current.enter(pathname)) return;

    const announce = (path: string, appLanguage: typeof language) => {
      const message = getPageAnnouncement(
        path,
        appLanguage,
        path === "/gyansarthi" && !user,
      );
      speak(message, appLanguage, {
        onStart: () => trackerRef.current.markStarted(path),
      });
    };

    stop();
    announce(pathname, languageRef.current);
    const handleFirstInteraction = () => {
      if (!trackerRef.current.shouldRetry(pathname)) return;
      stop();
      announce(pathname, languageRef.current);
    };
    window.addEventListener("pointerdown", handleFirstInteraction, {
      once: true,
      capture: true,
    });
    return () =>
      window.removeEventListener("pointerdown", handleFirstInteraction, true);
  }, [loading, pathname, speak, stop, user]);

  return null;
}

function GlobalVoiceNavigation({ pathname }: { pathname: string }) {
  const [, setLocation] = useLocation();
  const { recognitionResults, consumeRecognitionResult, stopListening } =
    useSpeechRecognition();
  const { stop } = useTTS();

  useEffect(() => {
    for (const result of recognitionResults) {
      if (!consumeRecognitionResult(result.id, "navigation")) continue;
      const target = getVoiceNavigationPath(result.transcript);
      if (target) {
        if (target !== pathname) {
          stop();
          setLocation(target);
        }
        continue;
      }

      if (isStopListeningCommand(result.transcript)) {
        stop();
        stopListening();
      }
    }
  }, [
    consumeRecognitionResult,
    pathname,
    recognitionResults,
    setLocation,
    stop,
    stopListening,
  ]);

  return null;
}

function Router() {
  const [pathname] = useLocation();
  return (
    <>
      <PageAnnouncement pathname={pathname} />
      <GlobalVoiceNavigation pathname={pathname} />
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/" component={Home} />
        <Route path="/quiz" component={QuizSelectionPage} />
        <Route path="/quiz/:category" component={Quiz} />
        <Route path="/results" component={QuizResultsPage} />
        <Route path="/analytics" component={Analytics} />
        <Route path="/profile" component={Profile} />
        <Route path="/lessons" component={Lessons} />
        <Route path="/notes">
          <Suspense
            fallback={
              <div className="gyansetu-container flex items-center justify-center">
                <p role="status">Loading notes...</p>
              </div>
            }
          >
            <Notes />
          </Suspense>
        </Route>
        <Route path="/schedules" component={Schedules} />
        <Route path="/gyansarthi" component={GyanSarthi} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  useStudyActivityTracker();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <SpeechRecognitionProvider>
            <TextToSpeechProvider>
              <ThemeProvider>
                <TooltipProvider>
                  <Toaster />
                  <Router />
                </TooltipProvider>
              </ThemeProvider>
            </TextToSpeechProvider>
          </SpeechRecognitionProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
