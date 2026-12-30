export type QuizCategory =
  "quant" | "reasoning" | "english" | "general-awareness" | "mix";

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface AuthService {
  register(email: string, password: string): Promise<AuthSession>;
  login(email: string, password: string): Promise<AuthSession | null>;
  refresh(refreshToken: string | undefined): Promise<AuthSession | null>;
  logout(refreshToken: string | undefined): Promise<void>;
  deleteAccount(userId: string): Promise<void>;
  getUser(userId: string): Promise<AuthUser | null>;
}

export type GyanSarthiLanguage = "english" | "hindi";

export interface GyanSarthiService {
  ask(
    userId: string,
    question: string,
    language: GyanSarthiLanguage,
  ): Promise<{ answer: string }>;
}

export interface QuizAnswerInput {
  questionId: string;
  selectedOptionIndex: number | null;
}

export interface ScoredAttemptInput {
  id: string;
  category: QuizCategory;
  completedAt: string;
  answers: readonly QuizAnswerInput[];
}

export interface ImportedScoredAttempt extends ScoredAttemptInput {
  importedUnverified: false;
}

export interface ImportedLegacyAttempt {
  id: string;
  category: QuizCategory;
  totalQuestions: number;
  correct: number;
  wrong: number;
  skipped: number;
  completedAt: string;
  importedUnverified: true;
}

export type ImportedAttempt = ImportedScoredAttempt | ImportedLegacyAttempt;

export interface StudyActivityInput {
  date: string;
  milliseconds: number;
}

export interface DeviceProgressInput {
  attempts: readonly ImportedAttempt[];
  studyActivity: readonly StudyActivityInput[];
}

export interface QuizAttemptRecord {
  id: string;
  category: QuizCategory;
  totalQuestions: number;
  correct: number;
  wrong: number;
  skipped: number;
  completedAt: string;
  importedUnverified: boolean;
  answers: readonly QuizAnswerInput[];
}

export interface UserDataService {
  createAttempt(
    userId: string,
    attempt: ScoredAttemptInput,
  ): Promise<QuizAttemptRecord>;
  listAttempts(userId: string): Promise<QuizAttemptRecord[]>;
  importDeviceProgress(
    userId: string,
    progress: DeviceProgressInput,
  ): Promise<{ imported: boolean }>;
  listStudyActivity(userId: string): Promise<StudyActivityInput[]>;
  replaceStudyActivity(
    userId: string,
    activity: readonly StudyActivityInput[],
  ): Promise<void>;
  clearProgress(userId: string): Promise<void>;
}

export interface AppServices {
  jwtSecret: Uint8Array;
  auth: AuthService;
  userData: UserDataService;
  gyanSarthi: GyanSarthiService;
}
