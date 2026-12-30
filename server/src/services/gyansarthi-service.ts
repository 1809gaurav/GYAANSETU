import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import { gyansarthiUsage } from "../db/schema";
import { HttpError } from "../errors/http-error";
import { DEFAULT_GYANSARTHI_DAILY_LIMIT } from "../config";
import type { GyanSarthiService } from "./contracts";
import type { GyanSarthiProvider } from "./gemini-provider";

export const GYANSARTHI_QUESTION_MAX_LENGTH = 1000;
export const GYANSARTHI_ANSWER_MAX_LENGTH = 600;
const PROVIDER_TIMEOUT_MS = 15_000;

export interface GyanSarthiUsageStore {
  reserve(
    userId: string,
    usageDate: string,
    dailyLimit: number,
  ): Promise<boolean>;
  release(userId: string, usageDate: string): Promise<void>;
}

export function getIndiaUsageDate(now = new Date()): string {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = new Map(
    dateParts.map((part) => [part.type, part.value] as const),
  );
  const year = values.get("year");
  const month = values.get("month");
  const day = values.get("day");
  if (!year || !month || !day) {
    throw new Error("Could not determine the India-local calendar date");
  }
  return `${year}-${month}-${day}`;
}

export function createGyanSarthiUsageStore(
  db: AppDatabase,
): GyanSarthiUsageStore {
  return {
    async reserve(userId, usageDate, dailyLimit) {
      const reserved = await db
        .insert(gyansarthiUsage)
        .values({ userId, usageDate, questionCount: 1 })
        .onConflictDoUpdate({
          target: [gyansarthiUsage.userId, gyansarthiUsage.usageDate],
          set: {
            questionCount: sql`${gyansarthiUsage.questionCount} + 1`,
            updatedAt: new Date(),
          },
          setWhere: lt(gyansarthiUsage.questionCount, dailyLimit),
        })
        .returning({ questionCount: gyansarthiUsage.questionCount });
      return reserved.length > 0;
    },

    async release(userId, usageDate) {
      await db
        .update(gyansarthiUsage)
        .set({
          questionCount: sql`${gyansarthiUsage.questionCount} - 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(gyansarthiUsage.userId, userId),
            eq(gyansarthiUsage.usageDate, usageDate),
            gt(gyansarthiUsage.questionCount, 0),
          ),
        );
    },
  };
}

export function createGyanSarthiService(
  usageStore: GyanSarthiUsageStore,
  provider: GyanSarthiProvider,
  now: () => Date = () => new Date(),
  timeoutMs = PROVIDER_TIMEOUT_MS,
  dailyLimit = DEFAULT_GYANSARTHI_DAILY_LIMIT,
): GyanSarthiService {
  return {
    async ask(userId, rawQuestion, language) {
      const question = rawQuestion.trim();
      if (
        question.length === 0 ||
        question.length > GYANSARTHI_QUESTION_MAX_LENGTH
      ) {
        throw new HttpError(
          400,
          "INVALID_QUESTION",
          "Question must contain 1 to 1000 characters",
        );
      }

      const usageDate = getIndiaUsageDate(now());
      const reserved = await usageStore.reserve(userId, usageDate, dailyLimit);
      if (!reserved) {
        throw new HttpError(
          429,
          "GYANSARTHI_DAILY_LIMIT",
          "Please try again later.",
        );
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const answer = await provider.generateAnswer(
          question,
          language,
          controller.signal,
        );
        const plainText = answer
          .replace(/```[\s\S]*?```/g, " ")
          .replace(/[`*_#]/g, "")
          .replace(/^\s*(?:[-+]\s+|\d+[.)]\s+)/gm, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, GYANSARTHI_ANSWER_MAX_LENGTH);
        if (!plainText) {
          throw new Error("Gemini returned an empty answer");
        }
        return { answer: plainText };
      } catch {
        try {
          await usageStore.release(userId, usageDate);
        } catch {
          console.error(
            "Could not release a failed GyanSarthi quota reservation",
          );
        }
        throw new HttpError(
          503,
          "GYANSARTHI_UNAVAILABLE",
          "Please try again later.",
        );
      } finally {
        clearTimeout(timeoutId);
      }
    },
  };
}
