export type GyanSarthiVoiceCommand =
  "send" | "stop" | "replay" | "clear" | "home";

const HINDI_COMMANDS: Readonly<Record<string, GyanSarthiVoiceCommand>> = {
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
  if (language !== "hindi") return null;
  const phrase = transcript
    .trim()
    .toLowerCase()
    .replace(/[।.!?]+$/g, "")
    .trim();
  return HINDI_COMMANDS[phrase] ?? null;
}
