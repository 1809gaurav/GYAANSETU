import { QUESTION_SUBJECTS } from "@/lib/question-bank";
import type { QuizCategory, QuizQuestion } from "@/lib/question-bank";

export const PROGRESS_STORAGE_KEY = "gyansetu-v1-progress";
export const PROGRESS_UPDATED_EVENT = "gyansetu-v1-progress-updated";

export interface QuizAnswerRecord {
  questionId: string;
  selectedOptionIndex: number | null;
}

export interface QuizResult {
  id: string;
  category: QuizCategory;
  totalQuestions: number;
  correct: number;
  wrong: number;
  skipped: number;
  completedAt: string;
  importedUnverified: boolean;
  answers: QuizAnswerRecord[] | null;
}

export interface QuizProgress {
  version: 2;
  attempts: QuizResult[];
}

export interface ProgressSummary {
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  attemptCount: number;
}

export type ProgressStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

const CATEGORIES: readonly QuizCategory[] = [...QUESTION_SUBJECTS, "mix"];
const TOTAL_QUESTION_COUNT = QUESTION_SUBJECTS.length * 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQuizCategory(value: unknown): value is QuizCategory {
  return (
    typeof value === "string" &&
    CATEGORIES.some((category) => category === value)
  );
}

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidCompletionDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isLegacyQuizResult(
  value: unknown,
): value is Omit<QuizResult, "id" | "importedUnverified" | "answers"> {
  if (!isRecord(value)) return false;
  const { category, totalQuestions, correct, wrong, skipped, completedAt } =
    value;

  return (
    isQuizCategory(category) &&
    totalQuestions === 25 &&
    isNonnegativeInteger(correct) &&
    isNonnegativeInteger(wrong) &&
    isNonnegativeInteger(skipped) &&
    isValidCompletionDate(completedAt) &&
    correct + wrong + skipped === 25
  );
}

function isQuizAnswerRecord(value: unknown): value is QuizAnswerRecord {
  return (
    isRecord(value) &&
    typeof value.questionId === "string" &&
    value.questionId.length > 0 &&
    (value.selectedOptionIndex === null ||
      (typeof value.selectedOptionIndex === "number" &&
        Number.isInteger(value.selectedOptionIndex) &&
        value.selectedOptionIndex >= 0 &&
        value.selectedOptionIndex < 4))
  );
}

function isQuizResult(value: unknown): value is QuizResult {
  if (!isRecord(value)) return false;
  const {
    id,
    category,
    totalQuestions,
    correct,
    wrong,
    skipped,
    completedAt,
    importedUnverified,
    answers,
  } = value;

  if (
    typeof id !== "string" ||
    !id ||
    !isQuizCategory(category) ||
    !isNonnegativeInteger(totalQuestions) ||
    !isNonnegativeInteger(correct) ||
    !isNonnegativeInteger(wrong) ||
    !isNonnegativeInteger(skipped) ||
    correct + wrong + skipped !== totalQuestions ||
    !isValidCompletionDate(completedAt) ||
    typeof importedUnverified !== "boolean"
  ) {
    return false;
  }

  if (importedUnverified) {
    return answers === null;
  }
  return (
    Array.isArray(answers) &&
    answers.length === totalQuestions &&
    answers.every(isQuizAnswerRecord) &&
    new Set(answers.map((answer) => answer.questionId)).size === answers.length
  );
}

function isQuizProgress(value: unknown): value is QuizProgress {
  return (
    isRecord(value) &&
    value.version === 2 &&
    Array.isArray(value.attempts) &&
    value.attempts.every(isQuizResult)
  );
}

export function createQuizResult(
  category: QuizCategory,
  questions: readonly QuizQuestion[],
  answers: readonly (number | null)[],
  completedAt = new Date().toISOString(),
  id = globalThis.crypto.randomUUID(),
): QuizResult {
  if (questions.length !== 25 || answers.length !== questions.length) {
    throw new Error("A quiz result requires 25 questions and 25 answer slots");
  }

  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  questions.forEach((question, index) => {
    const answer = answers[index];
    if (answer === null) {
      skipped += 1;
      return;
    }
    if (
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer >= question.options.length
    ) {
      throw new Error(`Answer ${index + 1} has an invalid option index`);
    }
    if (answer === question.answer) {
      correct += 1;
    } else {
      wrong += 1;
    }
  });

  return {
    id,
    category,
    totalQuestions: questions.length,
    correct,
    wrong,
    skipped,
    completedAt,
    importedUnverified: false,
    answers: questions.map((question, index) => ({
      questionId: question.id,
      selectedOptionIndex: answers[index],
    })),
  };
}

export function readQuizProgress(storage: ProgressStorage): QuizProgress {
  const serialized = storage.getItem(PROGRESS_STORAGE_KEY);
  if (serialized === null) {
    return { version: 2, attempts: [] };
  }

  const parsed: unknown = JSON.parse(serialized);
  if (
    isRecord(parsed) &&
    parsed.version === 1 &&
    Array.isArray(parsed.attempts) &&
    parsed.attempts.every(isLegacyQuizResult)
  ) {
    const upgraded: QuizProgress = {
      version: 2,
      attempts: parsed.attempts.map((attempt) => ({
        ...attempt,
        id: globalThis.crypto.randomUUID(),
        importedUnverified: true,
        answers: null,
      })),
    };
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(upgraded));
    return upgraded;
  }

  if (!isQuizProgress(parsed)) {
    throw new Error(
      "Saved GyanSetu progress is invalid; clear local data to reset it",
    );
  }

  return parsed;
}

export function saveQuizResult(
  result: QuizResult,
  storage: ProgressStorage,
): QuizProgress {
  const progress = readQuizProgress(storage);
  const updated = { ...progress, attempts: [...progress.attempts, result] };
  storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export function upsertQuizResult(
  result: QuizResult,
  storage: ProgressStorage,
): QuizProgress {
  if (!isQuizResult(result)) {
    throw new Error("Cannot save an invalid quiz result");
  }
  const progress = readQuizProgress(storage);
  const existingIndex = progress.attempts.findIndex(
    (attempt) => attempt.id === result.id,
  );
  const attempts = [...progress.attempts];
  if (existingIndex < 0) attempts.push(result);
  else attempts[existingIndex] = result;

  const updated: QuizProgress = { version: 2, attempts };
  replaceQuizProgress(updated, storage);
  return updated;
}

export function clearQuizProgress(storage: ProgressStorage): void {
  storage.removeItem(PROGRESS_STORAGE_KEY);
}

export function replaceQuizProgress(
  progress: QuizProgress,
  storage: ProgressStorage,
): void {
  if (!isQuizProgress(progress)) {
    throw new Error("Cannot save invalid GyanSetu progress");
  }
  storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
}

export function summarizeProgress(progress: QuizProgress): ProgressSummary {
  const totals = progress.attempts.reduce(
    (summary, attempt) => ({
      attempted: summary.attempted + attempt.correct + attempt.wrong,
      correct: summary.correct + attempt.correct,
      wrong: summary.wrong + attempt.wrong,
      skipped: summary.skipped + attempt.skipped,
    }),
    { attempted: 0, correct: 0, wrong: 0, skipped: 0 },
  );

  return {
    totalQuestions: TOTAL_QUESTION_COUNT,
    ...totals,
    accuracy:
      totals.attempted > 0 ? (totals.correct / totals.attempted) * 100 : 0,
    attemptCount: progress.attempts.length,
  };
}

export function notifyProgressChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
  }
}
