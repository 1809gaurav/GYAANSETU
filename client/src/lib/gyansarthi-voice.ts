export type GyanSarthiVoiceCommand =
  "ask" | "send" | "stop" | "replay" | "clear" | "home";

const ENGLISH_COMMANDS: Readonly<Record<string, GyanSarthiVoiceCommand>> = {
  ask: "ask",
  send: "send",
  stop: "stop",
  replay: "replay",
  clear: "clear",
  home: "home",
};
const HINDI_COMMANDS: Readonly<Record<string, GyanSarthiVoiceCommand>> = {
  पूछो: "ask",
  भेजो: "send",
  रुको: "stop",
  "दोबारा सुनाओ": "replay",
  मिटाओ: "clear",
  होम: "home",
};

export function getGyanSarthiVoiceCommand(
  transcript: string,
  language: "english" | "hindi",
): GyanSarthiVoiceCommand | null {
  const phrase = transcript
    .trim()
    .toLowerCase()
    .replace(/[।.!?]+$/g, "")
    .trim();
  return language === "hindi"
    ? (HINDI_COMMANDS[phrase] ?? ENGLISH_COMMANDS[phrase] ?? null)
    : (ENGLISH_COMMANDS[phrase] ?? null);
}
