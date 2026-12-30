import { readFile } from "node:fs/promises";
import { z } from "zod";

export const QUESTION_SUBJECTS = [
  "quant",
  "reasoning",
  "english",
  "general-awareness",
] as const;

const questionSchema = z
  .object({
    id: z.string().min(1).max(64),
    subject: z.enum(QUESTION_SUBJECTS),
    topic: z.string().min(1).max(120),
    question: z.string().min(1),
    options: z.tuple([
      z.string().min(1),
      z.string().min(1),
      z.string().min(1),
      z.string().min(1),
    ]),
    answer: z.number().int().min(0).max(3),
    explanation: z.string().min(1),
    source: z.string().max(100).optional(),
    reviewed: z.boolean(),
  })
  .strict();

const questionBankSchema = z.array(questionSchema).length(25);

export type SeedQuestion = z.infer<typeof questionSchema>;

export async function loadQuestionSeedData(): Promise<{
  subjects: string[];
  questions: SeedQuestion[];
}> {
  const questions: SeedQuestion[] = [];

  for (const subject of QUESTION_SUBJECTS) {
    const bankUrl = new URL(
      `../../../content/questions/${subject}.json`,
      import.meta.url,
    );
    const parsed: unknown = JSON.parse(await readFile(bankUrl, "utf8"));
    const bank = questionBankSchema.parse(parsed);

    if (bank.some((question) => question.subject !== subject)) {
      throw new Error(`Question subject does not match ${subject}.json`);
    }

    questions.push(...bank);
  }

  if (
    new Set(questions.map((question) => question.id)).size !== questions.length
  ) {
    throw new Error("Question IDs must be unique across all subject files");
  }

  return { subjects: [...QUESTION_SUBJECTS], questions };
}
