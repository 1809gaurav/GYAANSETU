import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getTableConfig } from "drizzle-orm/pg-core";
import {
  answers,
  gyansarthiUsage,
  quizAttempts,
  refreshTokens,
  settings,
  studyActivity,
  users,
} from "../server/src/db/schema";

test("emails are constrained to trimmed lowercase and uniquely indexed", () => {
  const config = getTableConfig(users);

  assert.ok(
    config.checks.some(
      (constraint) => constraint.name === "users_email_normalized_check",
    ),
  );
  assert.ok(
    config.indexes.some(
      (index) =>
        index.config.name === "users_email_lower_unique" && index.config.unique,
    ),
  );
});

test("attempt IDs are client supplied and totals are constrained", () => {
  const config = getTableConfig(quizAttempts);
  const idColumn = config.columns.find((column) => column.name === "id");

  assert.ok(idColumn);
  assert.equal(idColumn.hasDefault, false);
  assert.ok(
    config.primaryKeys.some(
      (key) =>
        key.columns.map((column) => column.name).join(",") === "user_id,id",
    ),
  );
  assert.ok(
    config.checks.some(
      (constraint) => constraint.name === "quiz_attempts_counts_check",
    ),
  );
});

test("user-owned records cascade on user deletion", () => {
  for (const table of [
    quizAttempts,
    answers,
    studyActivity,
    settings,
    refreshTokens,
  ]) {
    const config = getTableConfig(table);

    assert.ok(
      config.foreignKeys.some((key) => key.onDelete === "cascade"),
      `${config.name} must cascade when its user is deleted`,
    );
  }
});

test("study activity is keyed by user and local calendar date", () => {
  const config = getTableConfig(studyActivity);

  assert.deepEqual(
    config.primaryKeys[0].columns.map((column) => column.name),
    ["user_id", "activity_date"],
  );
});

test("answer uniqueness is scoped to its user and attempt", () => {
  const config = getTableConfig(answers);

  assert.ok(
    config.uniqueConstraints.some(
      (constraint) =>
        constraint.name === "answers_user_attempt_question_unique" &&
        constraint.columns.map((column) => column.name).join(",") ===
          "user_id,attempt_id,question_id",
    ),
  );
});

test("GyanSarthi usage is per-user per-date and cascades with its user", () => {
  const config = getTableConfig(gyansarthiUsage);

  assert.deepEqual(
    config.primaryKeys[0].columns.map((column) => column.name),
    ["user_id", "usage_date"],
  );
  assert.ok(
    config.checks.some(
      (constraint) =>
        constraint.name === "gyansarthi_usage_question_count_check",
    ),
  );
  assert.ok(config.foreignKeys.some((key) => key.onDelete === "cascade"));
});

test("GyanSarthi migration checks only that usage counts are nonnegative", async () => {
  const migration = await readFile(
    new URL("../migrations/0002_wooden_power_pack.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /question_count" >= 0\)/);
  assert.doesNotMatch(migration, /question_count" <=/);
});
