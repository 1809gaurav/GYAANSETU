export type AuthVoiceAction =
  | "focus-email"
  | "focus-password"
  | "submit"
  | "open-login"
  | "open-register"
  | "continue-guest";

const AUTH_VOICE_COMMANDS: Readonly<Record<string, AuthVoiceAction>> = {
  email: "focus-email",
  "email field": "focus-email",
  ईमेल: "focus-email",
  password: "focus-password",
  "password field": "focus-password",
  पासवर्ड: "focus-password",
  "sign in": "submit",
  login: "submit",
  "साइन इन": "submit",
  "create account": "submit",
  register: "submit",
  रजिस्टर: "submit",
  "खाता बनाएँ": "submit",
  "continue as guest": "continue-guest",
  "अतिथि के रूप में जारी रखें": "continue-guest",
};

export function getAuthVoiceAction(transcript: string): AuthVoiceAction | null {
  const phrase = transcript
    .toLowerCase()
    .trim()
    .replace(/[.,!?।]/g, "")
    .replace(/\s+/g, " ");
  return AUTH_VOICE_COMMANDS[phrase] ?? null;
}
