import assert from "node:assert/strict";
import { test } from "node:test";
import { isNewRecognitionResult } from "../client/src/lib/voice-results";

test("each recognition result id is processed once, including repeated phrases", () => {
  const first = { id: 1, transcript: "next question" };
  const samePhraseAgain = { id: 2, transcript: "next question" };

  assert.equal(isNewRecognitionResult(null, first.id), true);
  assert.equal(isNewRecognitionResult(first.id, first.id), false);
  assert.equal(isNewRecognitionResult(first.id, samePhraseAgain.id), true);
});

test("an older recognition result cannot replay after a newer result", () => {
  assert.equal(isNewRecognitionResult(4, 3), false);
});
