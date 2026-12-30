import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 254 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    deviceProgressImportedAt: timestamp("device_progress_imported_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "users_email_normalized_check",
      sql`${table.email} = lower(btrim(${table.email}))`,
    ),
    uniqueIndex("users_email_lower_unique").on(sql`lower(${table.email})`),
    index("users_created_at_idx").on(table.createdAt),
  ],
);

export const subjects = pgTable("subjects", {
  id: varchar("id", { length: 64 }).primaryKey(),
});

export const questions = pgTable(
  "questions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    subjectId: varchar("subject_id", { length: 64 })
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    topic: varchar("topic", { length: 120 }).notNull(),
    question: text("question").notNull(),
    options: text("options").array().notNull(),
    answerIndex: integer("answer_index").notNull(),
    explanation: text("explanation").notNull(),
    source: varchar("source", { length: 100 }),
    reviewed: boolean("reviewed").default(false).notNull(),
  },
  (table) => [
    check(
      "questions_options_count_check",
      sql`cardinality(${table.options}) = 4`,
    ),
    check(
      "questions_answer_index_check",
      sql`${table.answerIndex} >= 0 AND ${table.answerIndex} < cardinality(${table.options})`,
    ),
    index("questions_subject_topic_idx").on(table.subjectId, table.topic),
  ],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 32 }).notNull(),
    importedUnverified: boolean("imported_unverified").default(false).notNull(),
    questionCount: integer("question_count").notNull(),
    correctCount: integer("correct_count").default(0).notNull(),
    wrongCount: integer("wrong_count").default(0).notNull(),
    skippedCount: integer("skipped_count").default(0).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.id],
      name: "quiz_attempts_user_id_pk",
    }),
    check(
      "quiz_attempts_category_check",
      sql`${table.category} IN ('quant', 'reasoning', 'english', 'general-awareness', 'mix')`,
    ),
    check(
      "quiz_attempts_counts_check",
      sql`${table.questionCount} >= 0 AND ${table.correctCount} >= 0 AND ${table.wrongCount} >= 0 AND ${table.skippedCount} >= 0 AND ${table.correctCount} + ${table.wrongCount} + ${table.skippedCount} = ${table.questionCount}`,
    ),
    index("quiz_attempts_user_completed_at_idx").on(
      table.userId,
      table.completedAt,
    ),
  ],
);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: varchar("question_id", { length: 64 })
      .notNull()
      .references(() => questions.id, { onDelete: "restrict" }),
    selectedOptionIndex: integer("selected_option_index"),
    isCorrect: boolean("is_correct").default(false).notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId, table.attemptId],
      foreignColumns: [quizAttempts.userId, quizAttempts.id],
      name: "answers_attempt_owner_fk",
    }).onDelete("cascade"),
    unique("answers_user_attempt_question_unique").on(
      table.userId,
      table.attemptId,
      table.questionId,
    ),
    check(
      "answers_selected_option_index_check",
      sql`${table.selectedOptionIndex} IS NULL OR (${table.selectedOptionIndex} >= 0 AND ${table.selectedOptionIndex} < 4)`,
    ),
    index("answers_user_id_idx").on(table.userId),
  ],
);

export const studyActivity = pgTable(
  "study_activity",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activityDate: date("activity_date").notNull(),
    milliseconds: bigint("milliseconds", { mode: "number" }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.activityDate],
      name: "study_activity_user_date_pk",
    }),
    check("study_activity_milliseconds_check", sql`${table.milliseconds} >= 0`),
    index("study_activity_date_idx").on(table.activityDate),
  ],
);

export const settings = pgTable(
  "settings",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    language: varchar("language", { length: 16 }).default("english").notNull(),
    voiceEnabled: boolean("voice_enabled").default(true).notNull(),
    highContrastMode: boolean("high_contrast_mode").default(false).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "settings_language_check",
      sql`${table.language} IN ('english', 'hindi')`,
    ),
  ],
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    replacedByTokenId: uuid("replaced_by_token_id").references(
      (): AnyPgColumn => refreshTokens.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("refresh_tokens_user_expires_idx").on(table.userId, table.expiresAt),
    index("refresh_tokens_family_id_idx").on(table.familyId),
  ],
);

export const gyansarthiUsage = pgTable(
  "gyansarthi_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    usageDate: date("usage_date").notNull(),
    questionCount: integer("question_count").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.usageDate],
      name: "gyansarthi_usage_user_date_pk",
    }),
    check(
      "gyansarthi_usage_question_count_check",
      sql`${table.questionCount} >= 0`,
    ),
  ],
);
