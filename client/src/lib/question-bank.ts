import englishQuestions from "../../../content/questions/english.json";
import generalAwarenessQuestions from "../../../content/questions/general-awareness.json";
import hindiQuestionData from "../../../content/questions-hi.json";
import quantQuestions from "../../../content/questions/quant.json";
import reasoningQuestions from "../../../content/questions/reasoning.json";

export const QUESTION_SUBJECTS = [
  "quant",
  "reasoning",
  "english",
  "general-awareness",
] as const;

export type QuestionSubject = (typeof QUESTION_SUBJECTS)[number];
export type QuizCategory = QuestionSubject | "mix";

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  subject: QuestionSubject;
  topic: string;
  source?: string;
  reviewed?: boolean;
}

export interface QuestionDisplayContent {
  question: string;
  options: string[];
  explanation: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateHindiQuestionTranslations(
  value: unknown,
  questions: readonly QuizQuestion[],
): Readonly<Record<string, QuestionDisplayContent>> {
  if (!isRecord(value)) {
    throw new Error(
      "Hindi question translations must be an object keyed by id",
    );
  }

  const questionsById: Record<string, QuestionDisplayContent> = {};
  const questionIds = new Set(questions.map((question) => question.id));

  for (const question of questions) {
    const translation = value[question.id];
    if (!isRecord(translation)) {
      throw new Error(
        `Missing Hindi translation for question "${question.id}"`,
      );
    }

    const translatedQuestion = translation.question;
    const translatedExplanation = translation.explanation;
    const translatedOptions = translation.options;
    if (
      typeof translatedQuestion !== "string" ||
      typeof translatedExplanation !== "string" ||
      !Array.isArray(translatedOptions) ||
      translatedOptions.length !== 4 ||
      !translatedOptions.every(
        (option: unknown): option is string => typeof option === "string",
      )
    ) {
      throw new Error(`Hindi translation for "${question.id}" is invalid`);
    }

    questionsById[question.id] = {
      question: translatedQuestion,
      options: translatedOptions,
      explanation: translatedExplanation,
    };
  }

  const extraIds = Object.keys(value).filter((id) => !questionIds.has(id));
  if (extraIds.length > 0) {
    throw new Error(
      `Hindi translations contain unknown ids: ${extraIds.join(", ")}`,
    );
  }

  return questionsById;
}

export function validateQuestionBank(
  value: unknown,
  subject: QuestionSubject,
): QuizQuestion[] {
  if (!Array.isArray(value) || value.length !== 25) {
    throw new Error(
      `${subject} question bank must contain exactly 25 questions`,
    );
  }

  const ids = new Set<string>();
  const questions = value.map((item, index): QuizQuestion => {
    if (!isRecord(item)) {
      throw new Error(`${subject} question ${index + 1} must be an object`);
    }

    const {
      id,
      question,
      options,
      answer,
      explanation,
      subject: itemSubject,
      topic,
    } = item;

    if (
      typeof id !== "string" ||
      !id.trim() ||
      typeof question !== "string" ||
      !question.trim() ||
      typeof explanation !== "string" ||
      typeof itemSubject !== "string" ||
      itemSubject !== subject ||
      typeof topic !== "string" ||
      !topic.trim()
    ) {
      throw new Error(
        `${subject} question ${index + 1} has invalid text fields`,
      );
    }

    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      !options.every(
        (option: unknown): option is string => typeof option === "string",
      )
    ) {
      throw new Error(
        `${subject} question ${index + 1} must have four text options`,
      );
    }

    if (
      typeof answer !== "number" ||
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer >= options.length
    ) {
      throw new Error(
        `${subject} question ${index + 1} has an invalid answer index`,
      );
    }

    if (ids.has(id)) {
      throw new Error(`${subject} question bank contains duplicate id "${id}"`);
    }
    ids.add(id);

    if (item.source !== undefined && typeof item.source !== "string") {
      throw new Error(`${subject} question ${index + 1} has an invalid source`);
    }
    if (item.reviewed !== undefined && typeof item.reviewed !== "boolean") {
      throw new Error(
        `${subject} question ${index + 1} has an invalid reviewed flag`,
      );
    }

    return {
      id,
      question,
      options,
      answer,
      explanation,
      subject,
      topic,
      ...(typeof item.source === "string" ? { source: item.source } : {}),
      ...(typeof item.reviewed === "boolean"
        ? { reviewed: item.reviewed }
        : {}),
    };
  });

  return questions;
}

export const questionBanks: Record<QuestionSubject, QuizQuestion[]> = {
  quant: validateQuestionBank(quantQuestions, "quant"),
  reasoning: validateQuestionBank(reasoningQuestions, "reasoning"),
  english: validateQuestionBank(englishQuestions, "english"),
  "general-awareness": validateQuestionBank(
    generalAwarenessQuestions,
    "general-awareness",
  ),
};

export const hindiQuestionTranslations = validateHindiQuestionTranslations(
  hindiQuestionData,
  Object.values(questionBanks).flat(),
);

export function getQuestionDisplayContent(
  question: QuizQuestion,
  language: "english" | "hindi",
): QuestionDisplayContent {
  if (language === "english") {
    return {
      question: question.question,
      options: question.options,
      explanation: question.explanation,
    };
  }

  const translation = hindiQuestionTranslations[question.id];
  if (!translation) {
    throw new Error(`Hindi translation not found for "${question.id}"`);
  }
  return translation;
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[otherIndex]] = [
      shuffled[otherIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

export function createQuizAttempt(
  category: QuizCategory,
  random: () => number = Math.random,
): QuizQuestion[] {
  if (category !== "mix") {
    return shuffle(questionBanks[category], random);
  }

  const extraSubjectIndex = Math.floor(random() * QUESTION_SUBJECTS.length);
  const selectedQuestions = QUESTION_SUBJECTS.flatMap((subject, index) =>
    shuffle(questionBanks[subject], random).slice(
      0,
      index === extraSubjectIndex ? 7 : 6,
    ),
  );

  return shuffle(selectedQuestions, random);
}
