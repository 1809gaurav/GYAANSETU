import { useState, type FormEvent } from "react";
import { Redirect, useLocation } from "wouter";
import BottomNavigation from "@/components/layout/bottom-navigation";
import TricolorHeader from "@/components/layout/tricolor-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, getApiErrorMessage } from "@/hooks/use-auth";

type AuthMode = "login" | "register";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const [, setLocation] = useLocation();
  const { login, register, notice, user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === "register";

  if (user) return <Redirect to="/profile" />;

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
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="gyansetu-container">
      <TricolorHeader />
      <main className="flex-1 px-6 py-6" role="main">
        <Card className="mx-auto w-full max-w-md">
          <CardHeader>
            <CardTitle>
              {isRegister ? "Create your account" : "Sign in"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="auth-email">Email</Label>
                <Input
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
                <Label htmlFor="auth-password">Password</Label>
                <Input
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
                    ? "Use at least 8 characters."
                    : "Enter your account password."}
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
                  {notice}
                </p>
              )}
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || loading}
              >
                {loading
                  ? "Checking session..."
                  : isSubmitting
                    ? "Please wait..."
                    : isRegister
                      ? "Create account"
                      : "Sign in"}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm">
              {isRegister ? "Already have an account?" : "New to GyanSetu?"}{" "}
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => setLocation(isRegister ? "/login" : "/register")}
              >
                {isRegister ? "Sign in" : "Create account"}
              </Button>
            </p>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              You can continue using GyanSetu as a guest.
            </p>
          </CardContent>
        </Card>
      </main>
      <BottomNavigation currentPage="profile" />
    </div>
  );
}
