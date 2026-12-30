import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  answers,
  quizAttempts,
  questions,
  studyActivity,
  users,
} from "../db/schema";
import { HttpError } from "../errors/http-error";
import type {
  DeviceProgressInput,
  ImportedAttempt,
  QuizAnswerInput,
  QuizAttemptRecord,
  ScoredAttemptInput,
  StudyActivityInput,
  UserDataService,
} from "./contracts";

const REQUIRED_ATTEMPT_QUESTION_COUNT = 25;

interface ScoringQuestion {
  subjectId: string;
  options: readonly string[];
  answerIndex: number;
}

function assertUniqueAnswers(answerRows: readonly QuizAnswerInput[]): void {
  if (
    answerRows.length !== REQUIRED_ATTEMPT_QUESTION_COUNT ||
    new Set(answerRows.map((answer) => answer.questionId)).size !==
      answerRows.length
  ) {
    throw new HttpError(
      400,
      "INVALID_ANSWERS",
      "A quiz attempt must contain 25 distinct question answers",
    );
  }
}

export function calculateAttemptScore(
  category: ScoredAttemptInput["category"],
  answerRows: readonly QuizAnswerInput[],
  questionById: ReadonlyMap<string, ScoringQuestion>,
): {
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
} {
  assertUniqueAnswers(answerRows);
  if (questionById.size !== answerRows.length) {
    throw new HttpError(
      400,
      "INVALID_ANSWERS",
      "The attempt contains an unknown question",
    );
  }

  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  for (const submittedAnswer of answerRows) {
    const question = questionById.get(submittedAnswer.questionId);
    if (!question) {
      throw new HttpError(
        400,
        "INVALID_ANSWERS",
        "The attempt contains an unknown question",
      );
    }
    if (category !== "mix" && question.subjectId !== category) {
      throw new HttpError(
        400,
        "INVALID_ANSWERS",
        "Question subject does not match the quiz category",
      );
    }

    const { selectedOptionIndex } = submittedAnswer;
    if (selectedOptionIndex === null) {
      skippedCount += 1;
    } else if (
      !Number.isInteger(selectedOptionIndex) ||
      selectedOptionIndex < 0 ||
      selectedOptionIndex >= question.options.length
    ) {
      throw new HttpError(
        400,
        "INVALID_ANSWERS",
        "The attempt contains an invalid option index",
      );
    } else if (selectedOptionIndex === question.answerIndex) {
      correctCount += 1;
    } else {
      wrongCount += 1;
    }
  }

  return { correctCount, wrongCount, skippedCount };
}

function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

function toAttemptRecord(
  attempt: typeof quizAttempts.$inferSelect,
  answerRows: readonly {
    questionId: string;
    selectedOptionIndex: number | null;
  }[],
): QuizAttemptRecord {
  return {
    id: attempt.id,
    category: attempt.category as QuizAttemptRecord["category"],
    totalQuestions: attempt.questionCount,
    correct: attempt.correctCount,
    wrong: attempt.wrongCount,
    skipped: attempt.skippedCount,
    completedAt: attempt.completedAt.toISOString(),
    importedUnverified: attempt.importedUnverified,
    answers: answerRows,
  };
}

async function findAttempt(
  executor: Pick<AppDatabase, "select">,
  userId: string,
  attemptId: string,
): Promise<QuizAttemptRecord | null> {
  const [attempt] = await executor
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.id, attemptId)))
    .limit(1);
  if (!attempt) return null;

  const answerRows = await executor
    .select({
      questionId: answers.questionId,
      selectedOptionIndex: answers.selectedOptionIndex,
    })
    .from(answers)
    .where(and(eq(answers.userId, userId), eq(answers.attemptId, attemptId)));

  return toAttemptRecord(attempt, answerRows);
}

async function saveScoredAttempt(
  executor: Pick<AppDatabase, "select" | "insert">,
  userId: string,
  input: ScoredAttemptInput,
): Promise<QuizAttemptRecord> {
  const questionIds = input.answers.map((answer) => answer.questionId);
  const questionRows = await executor
    .select({
      id: questions.id,
      subjectId: questions.subjectId,
      options: questions.options,
      answerIndex: questions.answerIndex,
    })
    .from(questions)
    .where(inArray(questions.id, questionIds));
  const questionById = new Map(
    questionRows.map((question) => [question.id, question]),
  );
  const { correctCount, wrongCount, skippedCount } = calculateAttemptScore(
    input.category,
    input.answers,
    questionById,
  );

  const [createdAttempt] = await executor
    .insert(quizAttempts)
    .values({
      id: input.id,
      userId,
      category: input.category,
      questionCount: input.answers.length,
      correctCount,
      wrongCount,
      skippedCount,
      completedAt: new Date(input.completedAt),
    })
    .onConflictDoNothing()
    .returning();

  if (!createdAttempt) {
    const existing = await findAttempt(executor, userId, input.id);
    if (!existing) {
      throw new Error("Conflicting quiz attempt could not be loaded");
    }
    return existing;
  }

  await executor.insert(answers).values(
    input.answers.map((answer) => ({
      userId,
      attemptId: input.id,
      questionId: answer.questionId,
      selectedOptionIndex: answer.selectedOptionIndex,
      isCorrect:
        answer.selectedOptionIndex !== null &&
        answer.selectedOptionIndex ===
          questionById.get(answer.questionId)?.answerIndex,
    })),
  );

  return toAttemptRecord(createdAttempt, input.answers);
}

async function saveLegacyAttempt(
  executor: Pick<AppDatabase, "insert">,
  userId: string,
  input: Extract<ImportedAttempt, { importedUnverified: true }>,
): Promise<void> {
  if (
    input.totalQuestions !== REQUIRED_ATTEMPT_QUESTION_COUNT ||
    input.correct + input.wrong + input.skipped !== input.totalQuestions
  ) {
    throw new HttpError(
      400,
      "INVALID_LEGACY_ATTEMPT",
      "Imported attempt totals are invalid",
    );
  }

  await executor
    .insert(quizAttempts)
    .values({
      id: input.id,
      userId,
      category: input.category,
      questionCount: input.totalQuestions,
      correctCount: input.correct,
      wrongCount: input.wrong,
      skippedCount: input.skipped,
      completedAt: new Date(input.completedAt),
      importedUnverified: true,
    })
    .onConflictDoNothing();
}

function assertUniqueActivityDates(
  activity: readonly StudyActivityInput[],
): void {
  if (
    new Set(activity.map((record) => record.date)).size !== activity.length ||
    activity.some(
      (record) =>
        !isValidLocalDate(record.date) ||
        !Number.isSafeInteger(record.milliseconds) ||
        record.milliseconds < 0,
    )
  ) {
    throw new HttpError(
      400,
      "INVALID_STUDY_ACTIVITY",
      "Study activity dates or durations are invalid",
    );
  }
}

export function createUserDataService(db: AppDatabase): UserDataService {
  return {
    createAttempt(userId, input) {
      return db.transaction((transaction) =>
        saveScoredAttempt(transaction, userId, input),
      );
    },

    async listAttempts(userId) {
      const attempts = await db
        .select()
        .from(quizAttempts)
        .where(eq(quizAttempts.userId, userId))
        .orderBy(desc(quizAttempts.completedAt));
      if (attempts.length === 0) return [];

      const answerRows = await db
        .select({
          attemptId: answers.attemptId,
          questionId: answers.questionId,
          selectedOptionIndex: answers.selectedOptionIndex,
        })
        .from(answers)
        .where(
          and(
            eq(answers.userId, userId),
            inArray(
              answers.attemptId,
              attempts.map((attempt) => attempt.id),
            ),
          ),
        );
      const answersByAttempt = new Map<string, QuizAnswerInput[]>();

      for (const answer of answerRows) {
        const group = answersByAttempt.get(answer.attemptId) ?? [];
        group.push({
          questionId: answer.questionId,
          selectedOptionIndex: answer.selectedOptionIndex,
        });
        answersByAttempt.set(answer.attemptId, group);
      }

      return attempts.map((attempt) =>
        toAttemptRecord(attempt, answersByAttempt.get(attempt.id) ?? []),
      );
    },

    async importDeviceProgress(userId, progress: DeviceProgressInput) {
      assertUniqueActivityDates(progress.studyActivity);
      const attemptIds = progress.attempts.map((attempt) => attempt.id);
      if (new Set(attemptIds).size !== attemptIds.length) {
        throw new HttpError(
          400,
          "DUPLICATE_ATTEMPT_ID",
          "Imported attempt IDs must be unique",
        );
      }

      return db.transaction(async (transaction) => {
        const [user] = await transaction
          .select({
            deviceProgressImportedAt: users.deviceProgressImportedAt,
          })
          .from(users)
          .where(eq(users.id, userId))
          .for("update")
          .limit(1);
        if (!user) {
          throw new HttpError(
            401,
            "UNAUTHORIZED",
            "Authentication is required",
          );
        }
        if (user.deviceProgressImportedAt) return { imported: false };

        for (const attempt of progress.attempts) {
          if (attempt.importedUnverified) {
            await saveLegacyAttempt(transaction, userId, attempt);
          } else {
            await saveScoredAttempt(transaction, userId, attempt);
          }
        }

        if (progress.studyActivity.length > 0) {
          const now = new Date();
          await transaction
            .insert(studyActivity)
            .values(
              progress.studyActivity.map((record) => ({
                userId,
                activityDate: record.date,
                milliseconds: record.milliseconds,
                updatedAt: now,
              })),
            )
            .onConflictDoUpdate({
              target: [studyActivity.userId, studyActivity.activityDate],
              set: {
                milliseconds: sql`excluded.milliseconds`,
                updatedAt: now,
              },
            });
        }

        await transaction
          .update(users)
          .set({ deviceProgressImportedAt: new Date() })
          .where(eq(users.id, userId));

        return { imported: true };
      });
    },

    async listStudyActivity(userId) {
      return db
        .select({
          date: studyActivity.activityDate,
          milliseconds: studyActivity.milliseconds,
        })
        .from(studyActivity)
        .where(eq(studyActivity.userId, userId))
        .orderBy(studyActivity.activityDate);
    },

    async replaceStudyActivity(userId, activity) {
      assertUniqueActivityDates(activity);
      if (activity.length === 0) return;

      const now = new Date();
      await db
        .insert(studyActivity)
        .values(
          activity.map((record) => ({
            userId,
            activityDate: record.date,
            milliseconds: record.milliseconds,
            updatedAt: now,
          })),
        )
        .onConflictDoUpdate({
          target: [studyActivity.userId, studyActivity.activityDate],
          set: {
            milliseconds: sql`excluded.milliseconds`,
            updatedAt: now,
          },
        });
    },

    async clearProgress(userId) {
      await db.transaction(async (transaction) => {
        await transaction
          .delete(quizAttempts)
          .where(eq(quizAttempts.userId, userId));
        await transaction
          .delete(studyActivity)
          .where(eq(studyActivity.userId, userId));
      });
    },
  };
}
