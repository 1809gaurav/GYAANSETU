import assert from "node:assert/strict";
import { test } from "node:test";
import { getQuizCategoryVoiceCommand } from "../client/src/lib/quiz-voice-commands";

const cases = [
  ["quant", "quant"],
  ["क्वांट", "quant"],
  ["maths", "quant"],
  ["गणित", "quant"],
  ["reasoning", "reasoning"],
  ["रीज़निंग", "reasoning"],
  ["english quiz", "english"],
  ["अंग्रेज़ी क्विज़", "english"],
  ["English", "english"],
  ["अंग्रेज़ी", "english"],
  ["general awareness", "general-awareness"],
  ["GK", "general-awareness"],
  ["सामान्य ज्ञान", "general-awareness"],
  ["mix", "mix"],
  ["मिक्स", "mix"],
  ["CGL", "mix"],
  ["CHSL", "mix"],
  ["MTS", "mix"],
  ["सीजीएल", "mix"],
  ["सीएचएसएल", "mix"],
  ["एमटीएस", "mix"],
] as const;

for (const [phrase, category] of cases) {
  test(`quiz selection recognizes "${phrase}"`, () => {
    assert.equal(getQuizCategoryVoiceCommand(phrase), category);
  });
}

test("language-switch phrases are not mistaken for quiz categories", () => {
  assert.equal(getQuizCategoryVoiceCommand("switch to English"), null);
});
