import assert from "node:assert/strict";
import { test } from "node:test";
import { questionBanks } from "../client/src/lib/question-bank";
import {
  clearQuizProgress,
  createQuizResult,
  PROGRESS_STORAGE_KEY,
  readQuizProgress,
  saveQuizResult,
  summarizeProgress,
  type ProgressStorage,
} from "../client/src/lib/quiz-progress";

function createMemoryStorage(): ProgressStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("quiz results count correct, wrong, and skipped answers", () => {
  const questions = questionBanks.quant.slice(0, 25);
  const answers = questions.map((question, index) => {
    if (index < 10) return question.answer;
    if (index < 18) return (question.answer + 1) % question.options.length;
    return null;
  });

  const result = createQuizResult("quant", questions, answers);

  assert.equal(result.totalQuestions, 25);
  assert.equal(result.correct, 10);
  assert.equal(result.wrong, 8);
  assert.equal(result.skipped, 7);
});

test("progress is saved, summarized, and cleared on the device", () => {
  const storage = createMemoryStorage();
  const questions = questionBanks.quant.slice(0, 25);
  const answers = questions.map((question) => question.answer);
  const result = createQuizResult(
    "quant",
    questions,
    answers,
    "2026-12-29T00:00:00.000Z",
  );

  saveQuizResult(result, storage);
  const progress = readQuizProgress(storage);
  const summary = summarizeProgress(progress);

  assert.equal(summary.attemptCount, 1);
  assert.equal(summary.attempted, 25);
  assert.equal(summary.correct, 25);
  assert.equal(summary.accuracy, 100);

  clearQuizProgress(storage);
  assert.deepEqual(readQuizProgress(storage), { version: 2, attempts: [] });
  assert.equal(storage.getItem(PROGRESS_STORAGE_KEY), null);
});

test("legacy summaries receive stable ids without fabricated answers", () => {
  const storage = createMemoryStorage();
  storage.setItem(
    PROGRESS_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      attempts: [
        {
          category: "quant",
          totalQuestions: 25,
          correct: 12,
          wrong: 8,
          skipped: 5,
          completedAt: "2026-12-29T00:00:00.000Z",
        },
      ],
    }),
  );

  const migrated = readQuizProgress(storage);
  const firstId = migrated.attempts[0].id;
  const reread = readQuizProgress(storage);

  assert.equal(migrated.version, 2);
  assert.equal(migrated.attempts[0].importedUnverified, true);
  assert.equal(migrated.attempts[0].answers, null);
  assert.match(firstId, /^[0-9a-f-]{36}$/i);
  assert.equal(reread.attempts[0].id, firstId);
});

test("new device attempts retain question ids and selected answers", () => {
  const questions = questionBanks.quant.slice(0, 25);
  const answers = questions.map((question) => question.answer);
  const result = createQuizResult("quant", questions, answers);

  assert.equal(result.importedUnverified, false);
  assert.deepEqual(
    result.answers?.map((answer) => answer.questionId),
    questions.map((question) => question.id),
  );
  assert.deepEqual(
    result.answers?.map((answer) => answer.selectedOptionIndex),
    answers,
  );
});

test("rejects malformed or inconsistent stored progress", () => {
  const storage = createMemoryStorage();
  storage.setItem(PROGRESS_STORAGE_KEY, "{bad json");
  assert.throws(() => readQuizProgress(storage), SyntaxError);

  storage.setItem(
    PROGRESS_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      attempts: [
        {
          category: "quant",
          totalQuestions: 25,
          correct: 10,
          wrong: 10,
          skipped: 4,
          completedAt: "2026-12-29T00:00:00.000Z",
        },
      ],
    }),
  );
  assert.throws(() => readQuizProgress(storage), /progress is invalid/i);
});
