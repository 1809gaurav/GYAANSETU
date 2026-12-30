import { Switch, Route } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense, useState, useEffect } from "react";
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
import { LanguageProvider } from "@/hooks/use-language";
import { useStudyActivityTracker } from "@/hooks/use-study-activity";
import { AuthProvider } from "@/hooks/use-auth";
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

  useEffect(() => {
    let lastTap = 0;
    const handleDoubleTap = () => {
      const now = Date.now();
      if (now - lastTap < 300) {
        // Toggle listening mode via a custom event that components can listen to
        window.dispatchEvent(new CustomEvent("gyansetu-toggle-listening"));
      }
      lastTap = now;
    };

    window.addEventListener("click", handleDoubleTap);
    return () => window.removeEventListener("click", handleDoubleTap);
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

function Router() {
  return (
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
  );
}

function App() {
  useStudyActivityTracker();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <ThemeProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </ThemeProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
