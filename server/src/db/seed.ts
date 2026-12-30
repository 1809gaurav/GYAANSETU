import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { loadQuestionSeedData } from "./question-seed";
import { questions, subjects } from "./schema";

function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to seed questions");
  }
  return databaseUrl;
}

async function seedQuestionBank(): Promise<void> {
  const { subjects: subjectIds, questions: seedQuestions } =
    await loadQuestionSeedData();
  const db = drizzle(neon(getDatabaseUrl()));

  await db
    .insert(subjects)
    .values(subjectIds.map((id) => ({ id })))
    .onConflictDoNothing();

  await db
    .insert(questions)
    .values(
      seedQuestions.map(({ answer, subject, ...question }) => ({
        ...question,
        subjectId: subject,
        answerIndex: answer,
      })),
    )
    .onConflictDoUpdate({
      target: questions.id,
      set: {
        subjectId: sql`excluded.subject_id`,
        topic: sql`excluded.topic`,
        question: sql`excluded.question`,
        options: sql`excluded.options`,
        answerIndex: sql`excluded.answer_index`,
        explanation: sql`excluded.explanation`,
        source: sql`excluded.source`,
        reviewed: sql`excluded.reviewed`,
      },
    });

  const [subjectCount, questionCount] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(subjects),
    db.select({ count: sql<number>`count(*)::int` }).from(questions),
  ]);

  console.info(
    `Question seed complete: ${subjectCount[0].count} subjects, ${questionCount[0].count} questions.`,
  );
}

seedQuestionBank().catch((error: unknown) => {
  console.error("Question seed failed:", error);
  process.exitCode = 1;
});
