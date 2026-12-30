import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  examGuideSchema,
  getSlideText,
} from "../client/src/features/schedules/exam-guide-schema";

test("the supplied Exam Guide has three bilingual exams with seven slides", async () => {
  const source = await readFile("content/guide/exam-guide.json", "utf8");
  const guide = examGuideSchema.parse(JSON.parse(source));

  assert.deepEqual(
    guide.exams.map(({ id }) => id),
    ["cgl", "chsl", "mts"],
  );
  assert.ok(guide.exams.every(({ slides }) => slides.length === 7));
  assert.equal(guide.lastChecked, "2026-12-30");
  assert.equal(guide.officialSite, "https://ssc.gov.in");
});

test("slide narration follows the selected app language", () => {
  const slide = examGuideSchema.shape.exams.element.shape.slides.element.parse({
    title: { en: "Title", hi: "शीर्षक" },
    points: { en: ["English point"], hi: ["हिंदी बिंदु"] },
  });

  assert.equal(getSlideText(slide, "english"), "Title\nEnglish point");
  assert.equal(getSlideText(slide, "hindi"), "शीर्षक\nहिंदी बिंदु");
});
