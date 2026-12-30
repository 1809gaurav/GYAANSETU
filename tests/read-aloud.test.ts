import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ReadAloudQueue,
  splitSpeechIntoSentences,
} from "../client/src/lib/read-aloud";

test("splits English and Hindi read-aloud text into sentences", () => {
  assert.deepEqual(
    splitSpeechIntoSentences("First sentence. दूसरी बात। Last!"),
    ["First sentence.", "दूसरी बात।", "Last!"],
  );
});

test("resumes from the interrupted sentence, not the beginning", () => {
  const queue = new ReadAloudQueue();

  assert.equal(queue.begin("First. Second. Third."), "First.");
  assert.equal(queue.advance(), "Second.");
  assert.equal(queue.interrupt(), true);
  assert.equal(queue.resume(), "Second.");
  assert.equal(queue.advance(), "Third.");
  assert.equal(queue.advance(), null);
});

test("canceling read-aloud prevents resume after an action", () => {
  const queue = new ReadAloudQueue();

  queue.begin("First. Second.");
  queue.interrupt();
  queue.cancel();

  assert.equal(queue.resume(), null);
});
