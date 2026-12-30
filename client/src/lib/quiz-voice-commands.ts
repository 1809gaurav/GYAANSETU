import type { QuizCategory } from "./question-bank";

const QUIZ_CATEGORY_PHRASES: Readonly<Record<string, QuizCategory>> = {
  quant: "quant",
  क्वांट: "quant",
  maths: "quant",
  गणित: "quant",
  reasoning: "reasoning",
  रीज़निंग: "reasoning",
  "english quiz": "english",
  "अंग्रेज़ी क्विज़": "english",
  english: "english",
  अंग्रेज़ी: "english",
  "general awareness": "general-awareness",
  gk: "general-awareness",
  "सामान्य ज्ञान": "general-awareness",
  mix: "mix",
  मिक्स: "mix",
  cgl: "mix",
  chsl: "mix",
  mts: "mix",
  सीजीएल: "mix",
  सीएचएसएल: "mix",
  एमटीएस: "mix",
};

export function getQuizCategoryVoiceCommand(
  transcript: string,
): QuizCategory | null {
  const phrase = transcript
    .toLowerCase()
    .trim()
    .replace(/[.,!?।]/g, "")
    .replace(/\s+/g, " ");

  return QUIZ_CATEGORY_PHRASES[phrase] ?? null;
}
