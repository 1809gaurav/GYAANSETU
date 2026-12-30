import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendRecognitionResults,
  isNewRecognitionResult,
  RecognitionResultClaims,
} from "../client/src/lib/voice-results";

test("keeps all final recognition results from one browser event", () => {
  const results = appendRecognitionResults(
    [],
    [
      { id: 1, transcript: "next question" },
      { id: 2, transcript: "next question" },
    ],
  );

  assert.deepEqual(
    results.map(({ id }) => id),
    [1, 2],
  );
});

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

test("page and global navigation consumers each claim a result only once", () => {
  const claims = new RecognitionResultClaims();

  assert.equal(claims.claim(1, "page"), true);
  assert.equal(claims.claim(1, "page"), false);
  assert.equal(claims.claim(1, "navigation"), true);
  assert.equal(claims.claim(1, "navigation"), false);
});
