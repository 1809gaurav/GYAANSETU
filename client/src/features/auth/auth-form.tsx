import { useEffect, useRef, useState, type FormEvent } from "react";
import { Redirect, useLocation } from "wouter";
import BottomNavigation from "@/components/layout/bottom-navigation";
import TricolorHeader from "@/components/layout/tricolor-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, getApiErrorMessage } from "@/hooks/use-auth";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { useTTS } from "@/hooks/use-tts";
import { getAuthVoiceAction } from "@/lib/auth-voice";
import {
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";

type AuthMode = "login" | "register";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const [, setLocation] = useLocation();
  const { login, register, notice, user, loading } = useAuth();
  const { speak } = useTTS();
  const { language } = useLanguage();
  const t = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === "register";
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setIsSubmitting(true);

    try {
      if (isRegister) await register(email, password);
      else await login(email, password);
      setLocation("/");
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(
        language === "hindi"
          ? message.includes("Invalid email or password")
            ? t("auth.invalidCredentials")
            : message.includes("already exists")
              ? t("auth.emailExists")
              : message.includes("Network")
                ? t("auth.networkError")
                : isRegister
                  ? t("auth.registrationFailed")
                  : t("auth.loginFailed")
          : message,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (user) return;
    for (const result of recognitionResults) {
      if (
        !consumeRecognitionResult(result.id) ||
        getVoiceNavigationPath(result.transcript) ||
        isGlobalVoiceCommand(result.transcript) ||
        isStopListeningCommand(result.transcript)
      ) {
        continue;
      }
      const action = getAuthVoiceAction(result.transcript);
      if (action === "focus-email") {
        emailRef.current?.focus();
        speak(t("auth.emailFocused"), language);
      } else if (action === "focus-password") {
        passwordRef.current?.focus();
        speak(t("auth.passwordFocused"), language);
      } else if (action === "continue-guest") {
        setLocation("/");
      } else if (action === "submit") {
        const phrase = result.transcript
          .toLowerCase()
          .trim()
          .replace(/[.,!?।]/g, "")
          .replace(/\s+/g, " ");
        if (isRegister && ["sign in", "साइन इन"].includes(phrase)) {
          setLocation("/login");
        } else if (
          !isRegister &&
          ["create account", "register", "रजिस्टर", "खाता बनाएँ"].includes(phrase)
        ) {
          setLocation("/register");
        } else {
          formRef.current?.requestSubmit();
        }
      }
    }
  }, [
    consumeRecognitionResult,
    isRegister,
    language,
    recognitionResults,
    setLocation,
    speak,
    t,
    user,
  ]);

  if (user) return <Redirect to="/profile" />;

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6" role="main">
        <Card className="mx-auto w-full max-w-md">
          <CardHeader>
            <CardTitle>
              {isRegister ? t("auth.registerTitle") : t("auth.loginTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form ref={formRef} className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="auth-email">{t("auth.email")}</Label>
                <Input
                  ref={emailRef}
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  maxLength={254}
                  required
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  aria-describedby={error ? "auth-error" : undefined}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="auth-password">{t("auth.password")}</Label>
                <Input
                  ref={passwordRef}
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                  aria-describedby={
                    error ? "password-help auth-error" : "password-help"
                  }
                />
                <p id="password-help" className="text-sm text-muted-foreground">
                  {isRegister
                    ? t("auth.passwordRegisterHelp")
                    : t("auth.passwordLoginHelp")}
                </p>
              </div>
              {error && (
                <p
                  id="auth-error"
                  className="text-sm text-destructive"
                  role="alert"
                  aria-live="assertive"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p className="text-sm text-muted-foreground" role="status">
                  {t(notice)}
                </p>
              )}
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || loading}
              >
                {loading
                  ? t("auth.checking")
                  : isSubmitting
                    ? t("auth.wait")
                    : isRegister
                      ? t("profile.createAccount")
                      : t("profile.signIn")}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm">
              {isRegister ? t("auth.alreadyHaveAccount") : t("auth.newToApp")}{" "}
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => setLocation(isRegister ? "/login" : "/register")}
              >
                {isRegister ? t("profile.signIn") : t("profile.createAccount")}
              </Button>
            </p>
            <Button
              type="button"
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => setLocation("/")}
            >
              {t("auth.continueGuest")}
            </Button>
          </CardContent>
        </Card>
      </main>
      <BottomNavigation currentPage="profile" />
    </div>
  );
}
