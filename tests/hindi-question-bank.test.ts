import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getQuestionId(question: unknown): string {
  assert.ok(isRecord(question));
  if (!isRecord(question) || typeof question.id !== "string") {
    throw new Error("Every source question must have a string id");
  }
  return question.id;
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(
    await readFile(new URL(path, import.meta.url), "utf8"),
  ) as unknown;
}

test("Hindi question translations cover every question with four options", async () => {
  const [quant, reasoning, english, generalAwareness, hindi] =
    await Promise.all([
      readJson("../content/questions/quant.json"),
      readJson("../content/questions/reasoning.json"),
      readJson("../content/questions/english.json"),
      readJson("../content/questions/general-awareness.json"),
      readJson("../content/questions-hi.json"),
    ]);

  assert.ok(Array.isArray(quant));
  assert.ok(Array.isArray(reasoning));
  assert.ok(Array.isArray(english));
  assert.ok(Array.isArray(generalAwareness));
  assert.ok(isRecord(hindi));

  const sourceIds = [
    ...quant,
    ...reasoning,
    ...english,
    ...generalAwareness,
  ].map(getQuestionId);

  assert.equal(new Set(sourceIds).size, sourceIds.length);
  assert.deepEqual(Object.keys(hindi).sort(), [...sourceIds].sort());

  for (const id of sourceIds) {
    const translation: unknown = hindi[id];
    assert.ok(isRecord(translation), `Missing Hindi translation for ${id}`);
    assert.equal(typeof translation.question, "string");
    assert.equal(typeof translation.explanation, "string");
    assert.ok(Array.isArray(translation.options));
    assert.equal(translation.options.length, 4);
    assert.ok(
      translation.options.every((option) => typeof option === "string"),
    );
  }
});
