import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isGlobalVoiceShortcutAllowed,
  isDuplicateMouseGestureAfterTouch,
  isPointerVoiceGestureAllowed,
  isVoiceShortcutKey,
  SpeechPauseGate,
} from "../client/src/lib/voice-controller";

test("global voice shortcuts ignore typing and GyanSarthi chat", () => {
  assert.equal(isGlobalVoiceShortcutAllowed("/", { tagName: "INPUT" }), false);
  assert.equal(
    isGlobalVoiceShortcutAllowed("/quiz", { tagName: "TEXTAREA" }),
    false,
  );
  assert.equal(
    isGlobalVoiceShortcutAllowed("/gyansarthi", { tagName: "BODY" }),
    false,
  );
  assert.equal(
    isGlobalVoiceShortcutAllowed("/quiz", { tagName: "BODY" }),
    true,
  );
});

test("pointer voice gestures do not intercept interactive controls", () => {
  assert.equal(isPointerVoiceGestureAllowed("/", { tagName: "BUTTON" }), false);
  assert.equal(isPointerVoiceGestureAllowed("/", { tagName: "BODY" }), true);
});

test("J and F are listening shortcuts regardless of key case", () => {
  assert.equal(isVoiceShortcutKey("j"), true);
  assert.equal(isVoiceShortcutKey("F"), true);
  assert.equal(isVoiceShortcutKey("k"), false);
});

test("a synthesized mouse double click cannot toggle after the same touch gesture", () => {
  assert.equal(isDuplicateMouseGestureAfterTouch(1000, 1200), true);
  assert.equal(isDuplicateMouseGestureAfterTouch(1000, 1600), false);
});

test("speech pauses recognition and resumes only a previously requested session", () => {
  const gate = new SpeechPauseGate();

  assert.equal(gate.pauseForSpeech(true), true);
  assert.equal(gate.resumeAfterSpeech(), true);
  assert.equal(gate.resumeAfterSpeech(), false);
  assert.equal(gate.pauseForSpeech(false), false);
  assert.equal(gate.resumeAfterSpeech(), false);
});

test("a listening request made during speech starts after speech ends", () => {
  const gate = new SpeechPauseGate();

  gate.requestResumeAfterSpeech();
  assert.equal(gate.resumeAfterSpeech(), true);
});
