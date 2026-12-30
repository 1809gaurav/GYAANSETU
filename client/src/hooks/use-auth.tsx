import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { apiUrl } from "@/lib/api";
import {
  clearQuizProgress,
  notifyProgressChanged,
  readQuizProgress,
  replaceQuizProgress,
} from "@/lib/quiz-progress";
import type { QuizProgress, QuizResult } from "@/lib/quiz-progress";
import {
  clearStudyActivity,
  readStudyActivity,
  replaceStudyActivity,
  STUDY_ACTIVITY_UPDATED_EVENT,
} from "@/lib/study-stats";

const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
});
const authResponseSchema = z.object({
  user: userSchema,
  accessToken: z.string().min(1),
});
const answerSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionIndex: z.number().int().min(0).max(3).nullable(),
});
const serverAttemptSchema = z.object({
  id: z.string().uuid(),
  category: z.enum([
    "quant",
    "reasoning",
    "english",
    "general-awareness",
    "mix",
  ]),
  totalQuestions: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  wrong: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  completedAt: z.string().datetime({ offset: true }),
  importedUnverified: z.boolean(),
  answers: z.array(answerSchema),
});
const attemptsResponseSchema = z.object({
  attempts: z.array(serverAttemptSchema),
});
const studyActivityResponseSchema = z.object({
  activity: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      milliseconds: z.number().int().nonnegative(),
    }),
  ),
});
const importResponseSchema = z.object({ imported: z.boolean() });
const errorResponseSchema = z.object({
  error: z.object({ message: z.string() }),
});

type AuthUser = z.infer<typeof userSchema>;
type AuthResponse = z.infer<typeof authResponseSchema>;
type ServerAttempt = z.infer<typeof serverAttemptSchema>;
type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  notice: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  authenticatedFetch: (
    path: string,
    options?: RequestInit,
  ) => Promise<Response>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed";
}

async function parseResponse<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(
      `The server returned an invalid response (${response.status})`,
    );
  }

  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(payload);
    throw new Error(
      parsedError.success
        ? parsedError.data.error.message
        : `The request failed (${response.status})`,
    );
  }
  return schema.parse(payload);
}

function toLocalAttempt(attempt: ServerAttempt): QuizResult {
  return {
    id: attempt.id,
    category: attempt.category,
    totalQuestions: attempt.totalQuestions,
    correct: attempt.correct,
    wrong: attempt.wrong,
    skipped: attempt.skipped,
    completedAt: attempt.completedAt,
    importedUnverified: attempt.importedUnverified,
    answers: attempt.importedUnverified ? null : attempt.answers,
  };
}

function clearAccountDeviceData(): void {
  clearQuizProgress(window.localStorage);
  clearStudyActivity(window.localStorage);
  window.localStorage.removeItem("gyansetu-profile-preferences");
  window.localStorage.removeItem("gyansetu-high-contrast");
  window.localStorage.removeItem("gyansetu-offline-content");
  notifyProgressChanged();
}

async function postJson(
  path: string,
  body: unknown,
  accessToken: string,
): Promise<Response> {
  return fetch(apiUrl(path), {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSessionState] = useState<{
    user: AuthUser;
    accessToken: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const refreshPromiseRef = useRef<Promise<AuthResponse | null> | null>(null);

  const setSession = useCallback((next: AuthResponse | null) => {
    accessTokenRef.current = next?.accessToken ?? null;
    setSessionState(next);
  }, []);

  const refreshSession = useCallback((): Promise<AuthResponse | null> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const pending = (async () => {
      const response = await fetch(apiUrl("/api/auth/refresh"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (response.status === 401) return null;
      return parseResponse(response, authResponseSchema);
    })();

    refreshPromiseRef.current = pending;
    void pending.then(
      () => {
        if (refreshPromiseRef.current === pending) {
          refreshPromiseRef.current = null;
        }
      },
      () => {
        if (refreshPromiseRef.current === pending) {
          refreshPromiseRef.current = null;
        }
      },
    );
    return pending;
  }, []);

  const authenticatedFetch = useCallback(
    async (path: string, options: RequestInit = {}): Promise<Response> => {
      let accessToken = accessTokenRef.current;
      if (!accessToken) throw new Error("Please sign in to continue");

      const send = (token: string) => {
        const headers = new Headers(options.headers);
        headers.set("Authorization", `Bearer ${token}`);
        return fetch(apiUrl(path), {
          ...options,
          headers,
          credentials: "include",
        });
      };

      let response = await send(accessToken);
      if (response.status !== 401) return response;

      const refreshed = await refreshSession();
      if (!refreshed) {
        setSession(null);
        throw new Error("Your session expired. Please sign in again.");
      }

      setSession(refreshed);
      accessToken = refreshed.accessToken;
      response = await send(accessToken);
      if (response.status === 401) {
        setSession(null);
        throw new Error(
          "Your session is no longer valid. Please sign in again.",
        );
      }
      return response;
    },
    [refreshSession, setSession],
  );

  const syncDeviceProgress = useCallback(
    async (accessToken: string): Promise<void> => {
      const localProgress = readQuizProgress(window.localStorage);
      const localActivity = readStudyActivity(window.localStorage);
      const attempts = localProgress.attempts.map((attempt) =>
        attempt.importedUnverified
          ? {
              id: attempt.id,
              category: attempt.category,
              totalQuestions: attempt.totalQuestions,
              correct: attempt.correct,
              wrong: attempt.wrong,
              skipped: attempt.skipped,
              completedAt: attempt.completedAt,
              importedUnverified: true as const,
            }
          : {
              id: attempt.id,
              category: attempt.category,
              completedAt: attempt.completedAt,
              answers: attempt.answers ?? [],
              importedUnverified: false as const,
            },
      );
      const importResponse = await postJson(
        "/api/device-progress/import",
        {
          attempts,
          studyActivity: Object.entries(localActivity.millisecondsByDay).map(
            ([date, milliseconds]) => ({ date, milliseconds }),
          ),
        },
        accessToken,
      );
      const importResult = await parseResponse(
        importResponse,
        importResponseSchema,
      );

      if (!importResult.imported) {
        for (const attempt of localProgress.attempts) {
          if (attempt.importedUnverified || !attempt.answers) continue;
          const response = await postJson(
            "/api/quiz-attempts",
            {
              id: attempt.id,
              category: attempt.category,
              completedAt: attempt.completedAt,
              answers: attempt.answers,
            },
            accessToken,
          );
          await parseResponse(
            response,
            z.object({ attempt: serverAttemptSchema }),
          );
        }
      }

      const [attemptResponse, activityResponse] = await Promise.all([
        fetch(apiUrl("/api/quiz-attempts"), {
          credentials: "include",
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch(apiUrl("/api/study-activity"), {
          credentials: "include",
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);
      const [serverAttempts, serverActivity] = await Promise.all([
        parseResponse(attemptResponse, attemptsResponseSchema),
        parseResponse(activityResponse, studyActivityResponseSchema),
      ]);
      const savedById = new Map(
        serverAttempts.attempts.map((attempt) => [
          attempt.id,
          toLocalAttempt(attempt),
        ]),
      );

      if (!importResult.imported) {
        for (const attempt of localProgress.attempts) {
          if (attempt.importedUnverified && !savedById.has(attempt.id)) {
            savedById.set(attempt.id, attempt);
          }
        }
      }

      const nextProgress: QuizProgress = {
        version: 2,
        attempts: Array.from(savedById.values()),
      };
      replaceQuizProgress(nextProgress, window.localStorage);

      const millisecondsByDay = Object.fromEntries(
        serverActivity.activity.map(({ date, milliseconds }) => [
          date,
          milliseconds,
        ]),
      );
      if (!importResult.imported) {
        for (const [date, milliseconds] of Object.entries(
          localActivity.millisecondsByDay,
        )) {
          millisecondsByDay[date] = Math.max(
            millisecondsByDay[date] ?? 0,
            milliseconds,
          );
        }
      }
      replaceStudyActivity(
        { version: 1, millisecondsByDay },
        window.localStorage,
      );
    },
    [],
  );

  const authenticate = useCallback(
    async (
      endpoint: "login" | "register",
      email: string,
      password: string,
    ): Promise<void> => {
      if (session) {
        throw new Error("Sign out before signing in to another account.");
      }
      const response = await fetch(apiUrl(`/api/auth/${endpoint}`), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const authenticated = await parseResponse(response, authResponseSchema);
      setSession(authenticated);
      setNotice(null);

      try {
        await syncDeviceProgress(authenticated.accessToken);
      } catch (error) {
        console.error("Could not import device progress:", error);
        setNotice(
          "You are signed in, but device progress could not be synchronized.",
        );
      }
    },
    [session, setSession, syncDeviceProgress],
  );

  const login = useCallback(
    (email: string, password: string) => authenticate("login", email, password),
    [authenticate],
  );
  const register = useCallback(
    (email: string, password: string) =>
      authenticate("register", email, password),
    [authenticate],
  );

  const logout = useCallback(async (): Promise<void> => {
    let logoutError: Error | null = null;
    try {
      const response = await fetch(apiUrl("/api/auth/logout"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) {
        throw new Error(`Sign out failed (${response.status})`);
      }
    } catch (error) {
      logoutError =
        error instanceof Error ? error : new Error("Sign out failed");
    } finally {
      clearAccountDeviceData();
      setSession(null);
    }

    if (logoutError) throw logoutError;
  }, [setSession]);

  const deleteAccount = useCallback(async (): Promise<void> => {
    const response = await authenticatedFetch("/api/auth/account", {
      method: "DELETE",
    });
    if (!response.ok) {
      await parseResponse(response, z.never());
      throw new Error("Account deletion failed");
    }
    clearAccountDeviceData();
    setSession(null);
  }, [authenticatedFetch, setSession]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const refreshed = await refreshSession();
        if (!refreshed || !active) return;
        setSession(refreshed);
        try {
          await syncDeviceProgress(refreshed.accessToken);
        } catch (error) {
          console.error("Could not synchronize account progress:", error);
          if (active) {
            setNotice(
              "Your account is signed in, but device progress could not be synchronized.",
            );
          }
        }
      } catch (error) {
        console.error("Could not restore a saved session:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshSession, setSession, syncDeviceProgress]);

  useEffect(() => {
    if (!session) return;
    let timerId: number | undefined;
    const syncActivity = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        const localActivity = readStudyActivity(window.localStorage);
        const activity = Object.entries(localActivity.millisecondsByDay).map(
          ([date, milliseconds]) => ({ date, milliseconds }),
        );
        void authenticatedFetch("/api/study-activity", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activity }),
        }).catch((error: unknown) => {
          console.error("Could not sync study activity:", error);
          setNotice("Study activity could not be synchronized.");
        });
      }, 1000);
    };

    window.addEventListener(STUDY_ACTIVITY_UPDATED_EVENT, syncActivity);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener(STUDY_ACTIVITY_UPDATED_EVENT, syncActivity);
    };
  }, [authenticatedFetch, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      loading,
      notice,
      login,
      register,
      logout,
      deleteAccount,
      authenticatedFetch,
    }),
    [
      authenticatedFetch,
      deleteAccount,
      loading,
      login,
      logout,
      notice,
      register,
      session,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export function getServerAttemptResult(value: unknown): QuizResult {
  const response = z.object({ attempt: serverAttemptSchema }).parse(value);
  return toLocalAttempt(response.attempt);
}

export function getApiErrorMessage(error: unknown): string {
  return getErrorMessage(error);
}
