import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getListeningToggleAction,
  getGlobalVoiceAction,
  getVoiceConfirmationResponse,
  getPageAnnouncement,
  getVoiceNavigationPath,
  isStopListeningCommand,
  PageAnnouncementTracker,
} from "../client/src/lib/voice-navigation";

const navigationCases = [
  ["home", "/"],
  ["start quiz", "/quiz"],
  ["new quiz", "/quiz"],
  ["नया क्विज़", "/quiz"],
  ["results", "/results"],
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

test("shared voice controls match complete English and Hindi commands", () => {
  const cases = [
    ["help", "help"],
    ["मदद", "help"],
    ["where am I", "where"],
    ["मैं कहाँ हूँ", "where"],
    ["read page", "read"],
    ["पेज पढ़ो", "read"],
    ["pause", "pause"],
    ["रोको", "pause"],
    ["resume", "resume"],
    ["जारी रखो", "resume"],
    ["stop", "stop"],
    ["बंद करो", "stop"],
    ["repeat", "repeat"],
    ["दोहराओ", "repeat"],
    ["faster", "faster"],
    ["तेज़", "faster"],
    ["slower", "slower"],
    ["धीरे", "slower"],
    ["normal speed", "normal"],
    ["सामान्य गति", "normal"],
    ["scroll up", "scroll-up"],
    ["ऊपर", "scroll-up"],
    ["scroll down", "scroll-down"],
    ["नीचे", "scroll-down"],
    ["back", "back"],
    ["वापस", "back"],
  ] as const;

  for (const [phrase, action] of cases) {
    assert.equal(getGlobalVoiceAction(phrase), action);
  }
  assert.equal(getGlobalVoiceAction("please read page"), null);
});

test("spoken confirmation accepts only exact yes and no phrases", () => {
  assert.equal(getVoiceConfirmationResponse("yes"), "yes");
  assert.equal(getVoiceConfirmationResponse("हाँ"), "yes");
  assert.equal(getVoiceConfirmationResponse("हां"), "yes");
  assert.equal(getVoiceConfirmationResponse("no"), "no");
  assert.equal(getVoiceConfirmationResponse("नहीं"), "no");
  assert.equal(getVoiceConfirmationResponse("yes please"), null);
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
    "आप ज्ञान सारथी पेज पर हैं। बोलने के लिए दो बार टैप करें। ज्ञान सारथी का उपयोग करने के लिए कृपया साइन इन करें।",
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
