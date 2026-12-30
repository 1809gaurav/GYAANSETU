import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getListeningToggleAction,
  getPageAnnouncement,
  getVoiceNavigationPath,
  isStopListeningCommand,
  PageAnnouncementTracker,
} from "../client/src/lib/voice-navigation";

const navigationCases = [
  ["home", "/"],
  ["start quiz", "/quiz"],
  ["videos", "/lessons"],
  ["वीडियो", "/lessons"],
  ["notes", "/notes"],
  ["नोट्स", "/notes"],
  ["stats", "/analytics"],
  ["मेरी प्रगति", "/analytics"],
  ["guide", "/schedules"],
  ["गाइड", "/schedules"],
  ["profile", "/profile"],
  ["ज्ञान सारथी", "/gyansarthi"],
] as const;

for (const [phrase, path] of navigationCases) {
  test(`global navigation recognizes "${phrase}"`, () => {
    assert.equal(getVoiceNavigationPath(phrase), path);
  });
}

test("global navigation requires the whole transcript to match", () => {
  assert.equal(getVoiceNavigationPath("please open notes"), null);
});

test("stop listening recognizes a whole phrase only", () => {
  assert.equal(isStopListeningCommand("रुको"), true);
  assert.equal(isStopListeningCommand("please रुको"), false);
});

test("voice shortcuts toggle listening without affecting one click targets", () => {
  assert.equal(getListeningToggleAction(false), "start");
  assert.equal(getListeningToggleAction(true), "stop");
});

test("page announcements are available in English and Hindi", () => {
  assert.equal(
    getPageAnnouncement("/notes", "english"),
    "Notes page. Double tap to speak.",
  );
  assert.equal(
    getPageAnnouncement("/notes", "hindi"),
    "आप नोट्स पेज पर हैं। बोलने के लिए दो बार टैप करें।",
  );
  assert.equal(
    getPageAnnouncement("/gyansarthi", "hindi", true),
    "आप ज्ञान सारथी पेज पर हैं। बोलने के लिए दो बार टैप करें। GyanSarthi का उपयोग करने के लिए कृपया साइन इन करें।",
  );
});

test("each route is announced once and can retry after blocked startup speech", () => {
  const tracker = new PageAnnouncementTracker();

  assert.equal(tracker.enter("/notes"), true);
  assert.equal(tracker.enter("/notes"), false);
  assert.equal(tracker.shouldRetry("/notes"), true);
  tracker.markStarted("/notes");
  assert.equal(tracker.shouldRetry("/notes"), false);
  assert.equal(tracker.enter("/profile"), true);
  assert.equal(tracker.shouldRetry("/profile"), true);
});
