export type VoiceShortcutTarget = {
  tagName: string;
  isContentEditable?: boolean;
  role?: string | null;
};

export const SPEECH_STARTED_EVENT = "gyansetu-speech-started";
export const SPEECH_ENDED_EVENT = "gyansetu-speech-ended";
export const VOICE_LISTENING_STARTED_EVENT = "gyansetu-voice-listening-started";
export const VOICE_LISTENING_ENDED_EVENT = "gyansetu-voice-listening-ended";

export function isGlobalVoiceShortcutAllowed(
  pathname: string,
  target: VoiceShortcutTarget | null,
): boolean {
  if (pathname === "/gyansarthi" || pathname.startsWith("/gyansarthi/")) {
    return false;
  }

  if (!target) return true;
  return !(
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName.toUpperCase()) ||
    target.role === "textbox"
  );
}

export function isPointerVoiceGestureAllowed(
  pathname: string,
  target: VoiceShortcutTarget | null,
): boolean {
  if (!isGlobalVoiceShortcutAllowed(pathname, target)) return false;
  if (!target) return true;

  return (
    !["BUTTON", "A", "INPUT", "TEXTAREA", "SELECT"].includes(
      target.tagName.toUpperCase(),
    ) && target.role !== "button"
  );
}

export function isVoiceShortcutKey(key: string): boolean {
  return key.toLowerCase() === "j" || key.toLowerCase() === "f";
}

export function isDuplicateMouseGestureAfterTouch(
  lastTouchToggleTime: number,
  now: number,
): boolean {
  return now - lastTouchToggleTime < 500;
}

export class SpeechPauseGate {
  private resumeRequested = false;

  pauseForSpeech(wasListening: boolean): boolean {
    if (wasListening) this.resumeRequested = true;
    return wasListening;
  }

  requestResumeAfterSpeech(): void {
    this.resumeRequested = true;
  }

  resumeAfterSpeech(): boolean {
    const shouldResume = this.resumeRequested;
    this.resumeRequested = false;
    return shouldResume;
  }

  cancel(): void {
    this.resumeRequested = false;
  }
}
