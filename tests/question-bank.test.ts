import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  createQuizAttempt,
  getQuestionDisplayContent,
  questionBanks,
  QUESTION_SUBJECTS,
  validateQuestionBank,
} from "../client/src/lib/question-bank";

for (const subject of QUESTION_SUBJECTS) {
  test(`${subject} JSON is valid and contains 25 usable questions`, () => {
    const raw = readFileSync(
      new URL(`../content/questions/${subject}.json`, import.meta.url),
      "utf8",
    );
    const questions = validateQuestionBank(JSON.parse(raw), subject);

    assert.equal(questions.length, 25);
    assert.equal(new Set(questions.map((question) => question.id)).size, 25);
    for (const question of questions) {
      assert.equal(question.options.length, 4);
      assert.ok(
        question.answer >= 0 && question.answer < question.options.length,
      );
    }
  });
}

test("rejects a question whose answer is outside its options", () => {
  const invalidQuestions = questionBanks.quant.map((question, index) =>
    index === 0 ? { ...question, answer: question.options.length } : question,
  );

  assert.throws(
    () => validateQuestionBank(invalidQuestions, "quant"),
    /answer index/i,
  );
});

test("subject attempts contain all 25 questions in shuffled order", () => {
  const attempt = createQuizAttempt("quant", () => 0);

  assert.equal(attempt.length, 25);
  assert.deepEqual(
    new Set(attempt.map((question) => question.id)),
    new Set(questionBanks.quant.map((question) => question.id)),
  );
  assert.notDeepEqual(
    attempt.map((question) => question.id),
    questionBanks.quant.map((question) => question.id),
  );
});

test("Mix has 25 unique questions with six or seven from every subject", () => {
  const attempt = createQuizAttempt("mix", () => 0.5);
  const counts = new Map(
    QUESTION_SUBJECTS.map((subject) => [
      subject,
      attempt.filter((question) => question.subject === subject).length,
    ]),
  );

  assert.equal(attempt.length, 25);
  assert.equal(
    new Set(attempt.map((question) => `${question.subject}:${question.id}`))
      .size,
    25,
  );
  assert.deepEqual(
    Array.from(counts.values()).sort((first, second) => first - second),
    [6, 6, 6, 7],
  );
});

test("switching display language preserves the question id and answer index", () => {
  const attempt = createQuizAttempt("quant", () => 0);
  const question = attempt[0];
  const answerIndex = question.answer;
  const english = getQuestionDisplayContent(question, "english");
  const hindi = getQuestionDisplayContent(question, "hindi");

  assert.notEqual(hindi.question, english.question);
  assert.equal(hindi.options.length, 4);
  assert.equal(question.id, attempt[0].id);
  assert.equal(question.answer, answerIndex);
  assert.deepEqual(question.options, english.options);
});
