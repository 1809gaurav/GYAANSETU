import assert from "node:assert/strict";
import { test } from "node:test";
import { getAuthVoiceAction } from "../client/src/lib/auth-voice";

test("auth voice commands focus fields without speaking field values", () => {
  assert.equal(getAuthVoiceAction("email"), "focus-email");
  assert.equal(getAuthVoiceAction("ईमेल"), "focus-email");
  assert.equal(getAuthVoiceAction("password"), "focus-password");
  assert.equal(getAuthVoiceAction("पासवर्ड"), "focus-password");
});

test("auth voice commands submit, navigate, and continue as guest", () => {
  assert.equal(getAuthVoiceAction("sign in"), "submit");
  assert.equal(getAuthVoiceAction("create account"), "submit");
  assert.equal(getAuthVoiceAction("continue as guest"), "continue-guest");
  assert.equal(getAuthVoiceAction("अतिथि के रूप में जारी रखें"), "continue-guest");
  assert.equal(getAuthVoiceAction("sign in please"), null);
});
