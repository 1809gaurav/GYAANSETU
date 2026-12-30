import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateAttemptScore } from "../server/src/services/user-data-service";
import type { QuizAnswerInput } from "../server/src/services/contracts";

test("server-side scoring counts correct, wrong, and skipped answers", () => {
  const questions = new Map(
    Array.from({ length: 25 }, (_, index) => {
      const id = `quant-${index}`;
      return [
        id,
        {
          subjectId: "quant",
          options: ["a", "b", "c", "d"],
          answerIndex: index % 4,
        },
      ] as const;
    }),
  );
  const answers: QuizAnswerInput[] = Array.from({ length: 25 }, (_, index) => ({
    questionId: `quant-${index}`,
    selectedOptionIndex:
      index < 10 ? index % 4 : index < 18 ? ((index % 4) + 1) % 4 : null,
  }));

  assert.deepEqual(calculateAttemptScore("quant", answers, questions), {
    correctCount: 10,
    wrongCount: 8,
    skippedCount: 7,
  });
});

test("server-side scoring rejects unknown questions and mismatched subjects", () => {
  const questions = new Map(
    Array.from({ length: 25 }, (_, index) => {
      const id = `reasoning-${index}`;
      return [
        id,
        {
          subjectId: "reasoning",
          options: ["a", "b", "c", "d"],
          answerIndex: 0,
        },
      ] as const;
    }),
  );
  const answers: QuizAnswerInput[] = Array.from({ length: 25 }, (_, index) => ({
    questionId: index === 0 ? "missing-0" : `reasoning-${index}`,
    selectedOptionIndex: 0,
  }));

  assert.throws(
    () => calculateAttemptScore("quant", answers, questions),
    /unknown question/i,
  );
  assert.throws(
    () =>
      calculateAttemptScore(
        "quant",
        Array.from({ length: 25 }, (_, index) => ({
          questionId: `reasoning-${index}`,
          selectedOptionIndex: 0,
        })),
        questions,
      ),
    /does not match/i,
  );
});
