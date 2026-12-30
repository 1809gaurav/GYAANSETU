import assert from "node:assert/strict";
import { test } from "node:test";
import {
  insertExamPackSchema,
  insertQuestionSchema,
  insertUserAnswerSchema,
  insertUserProgressSchema,
  insertUserSchema,
  type InsertExamPack,
  type InsertQuestion,
  type InsertUser,
  type InsertUserAnswer,
  type InsertUserProgress,
} from "../shared/schema";

test("insertUserSchema accepts valid input and rejects a missing username", () => {
  const valid: InsertUser = {
    username: "learner",
    password: "demo-pass",
    preferredLanguage: "english",
  };

  assert.equal(insertUserSchema.safeParse(valid).success, true);
  assert.equal(
    insertUserSchema.safeParse({ password: "demo-pass" }).success,
    false,
  );
});

test("insertExamPackSchema accepts valid input and rejects a nonnumeric size", () => {
  const valid: InsertExamPack = {
    title: "SSC practice",
    description: "Practice pack",
    category: "SSC",
    totalQuestions: 20,
    size: 2,
    language: "english",
  };

  assert.equal(insertExamPackSchema.safeParse(valid).success, true);
  assert.equal(
    insertExamPackSchema.safeParse({ ...valid, size: "small" }).success,
    false,
  );
});

test("insertQuestionSchema accepts valid input and rejects missing question text", () => {
  const valid: InsertQuestion = {
    questionText: "Sample prompt",
    options: [{ id: "a", text: "Option A", isCorrect: true }],
    explanation: "Sample explanation",
    difficulty: "easy",
    category: "practice",
    language: "english",
  };

  assert.equal(insertQuestionSchema.safeParse(valid).success, true);
  assert.equal(
    insertQuestionSchema.safeParse({ ...valid, questionText: undefined })
      .success,
    false,
  );
});

test("insertUserProgressSchema accepts valid input and rejects a nonnumeric count", () => {
  const valid: InsertUserProgress = {
    userId: "user-1",
    examPackId: "pack-1",
    questionsAttempted: 2,
    correctAnswers: 1,
  };

  assert.equal(insertUserProgressSchema.safeParse(valid).success, true);
  assert.equal(
    insertUserProgressSchema.safeParse({
      ...valid,
      questionsAttempted: "two",
    }).success,
    false,
  );
});

test("insertUserAnswerSchema accepts valid input and rejects a nonboolean result", () => {
  const valid: InsertUserAnswer = {
    userId: "user-1",
    questionId: "question-1",
    selectedOption: "a",
    isCorrect: true,
  };

  assert.equal(insertUserAnswerSchema.safeParse(valid).success, true);
  assert.equal(
    insertUserAnswerSchema.safeParse({ ...valid, isCorrect: "yes" }).success,
    false,
  );
});
