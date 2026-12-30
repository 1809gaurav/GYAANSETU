import type { AppLanguage } from "@/hooks/use-language";
import { translate, type TranslationKey } from "@/lib/translations";

const VOICE_NAVIGATION_PATHS: Readonly<Record<string, string>> = {
  home: "/",
  "go home": "/",
  "main menu": "/",
  results: "/results",
  "last result": "/results",
  "new quiz": "/quiz",
  "नया क्विज़": "/quiz",
  "start page": "/",
  होम: "/",
  "मुख्य पेज": "/",
  quiz: "/quiz",
  "start quiz": "/quiz",
  "begin quiz": "/quiz",
  test: "/quiz",
  "start test": "/quiz",
  videos: "/lessons",
  video: "/lessons",
  lessons: "/lessons",
  वीडियो: "/lessons",
  "video lessons": "/lessons",
  notes: "/notes",
  note: "/notes",
  नोट्स: "/notes",
  नोट: "/notes",
  stats: "/analytics",
  statistics: "/analytics",
  analytics: "/analytics",
  progress: "/analytics",
  performance: "/analytics",
  "मेरी प्रगति": "/analytics",
  विश्लेषण: "/analytics",
  profile: "/profile",
  settings: "/profile",
  "audio settings": "/profile",
  preferences: "/profile",
  प्रोफ़ाइल: "/profile",
  "ऑडियो सेटिंग्स": "/profile",
  guide: "/schedules",
  "exam guide": "/schedules",
  "exam schedule": "/schedules",
  schedules: "/schedules",
  गाइड: "/schedules",
  "परीक्षा गाइड": "/schedules",
  gyansarthi: "/gyansarthi",
  sarthi: "/gyansarthi",
  "ज्ञान सारथी": "/gyansarthi",
};

const STOP_LISTENING_PHRASES = new Set([
  "stop listening",
  "stop",
  "quiet",
  "silence",
  "रुको",
  "बंद करो",
  "स्टॉप",
]);

const GLOBAL_VOICE_ACTIONS: Readonly<Record<string, string>> = {
  help: "help",
  मदद: "help",
  "where am i": "where",
  "मैं कहाँ हूँ": "where",
  "read page": "read",
  "पेज पढ़ो": "read",
  pause: "pause",
  रोको: "pause",
  resume: "resume",
  "जारी रखो": "resume",
  stop: "stop",
  "बंद करो": "stop",
  repeat: "repeat",
  दोहराओ: "repeat",
  faster: "faster",
  तेज़: "faster",
  slower: "slower",
  धीरे: "slower",
  "normal speed": "normal",
  "सामान्य गति": "normal",
  "scroll up": "scroll-up",
  ऊपर: "scroll-up",
  "scroll down": "scroll-down",
  नीचे: "scroll-down",
  back: "back",
  वापस: "back",
};

const PAGE_NAME_KEYS: Readonly<Record<string, TranslationKey>> = {
  "/": "voice.homeName",
  "/quiz": "voice.quizName",
  "/results": "results.title",
  "/lessons": "voice.videosName",
  "/notes": "voice.notesName",
  "/analytics": "voice.statsName",
  "/gyansarthi": "voice.gyansarthiName",
  "/schedules": "voice.guideName",
  "/profile": "voice.profileName",
  "/login": "voice.loginName",
  "/register": "voice.registerName",
};

const PAGE_HELP_KEYS: Readonly<Record<string, TranslationKey>> = {
  "/": "voice.helpHome",
  "/quiz": "voice.helpQuizSelection",
  "/results": "voice.helpResults",
  "/lessons": "voice.helpVideos",
  "/notes": "voice.helpNotes",
  "/analytics": "voice.helpStats",
  "/gyansarthi": "voice.helpGyan",
  "/schedules": "voice.helpGuide",
  "/profile": "voice.helpProfile",
  "/login": "voice.helpAuth",
  "/register": "voice.helpAuth",
};

function normalizeVoicePhrase(phrase: string): string {
  return phrase
    .toLowerCase()
    .trim()
    .replace(/[.,!?।]/g, "")
    .replace(/\s+/g, " ");
}

export function getVoiceNavigationPath(transcript: string): string | null {
  return VOICE_NAVIGATION_PATHS[normalizeVoicePhrase(transcript)] ?? null;
}

export function isStopListeningCommand(transcript: string): boolean {
  return STOP_LISTENING_PHRASES.has(normalizeVoicePhrase(transcript));
}

export function getGlobalVoiceAction(transcript: string): string | null {
  return GLOBAL_VOICE_ACTIONS[normalizeVoicePhrase(transcript)] ?? null;
}

export function isGlobalVoiceCommand(transcript: string): boolean {
  return getGlobalVoiceAction(transcript) !== null;
}

export function getVoiceConfirmationResponse(
  transcript: string,
): "yes" | "no" | null {
  const phrase = normalizeVoicePhrase(transcript);
  if (["yes", "हाँ", "हां"].includes(phrase)) return "yes";
  if (["no", "नहीं"].includes(phrase)) return "no";
  return null;
}

export function getListeningToggleAction(
  isListening: boolean,
): "start" | "stop" {
  return isListening ? "stop" : "start";
}

export function getPageAnnouncement(
  pathname: string,
  language: AppLanguage,
  includeGyanSarthiSignIn = false,
): string {
  const route = pathname.startsWith("/quiz/") ? "/quiz" : pathname;
  const page = translate(PAGE_NAME_KEYS[route] ?? "notFound.title", language);
  const pageAnnouncement = translate("voice.pageAnnouncement", language, {
    page,
  });
  if (route !== "/gyansarthi" || !includeGyanSarthiSignIn) {
    return pageAnnouncement;
  }
  const signInMessage = translate("gyan.signInMessage", language);
  return `${pageAnnouncement} ${signInMessage}`;
}

export function getPageVoiceHelp(
  pathname: string,
  language: AppLanguage,
): string {
  const route = pathname.startsWith("/quiz/") ? "/quiz" : pathname;
  return translate(PAGE_HELP_KEYS[route] ?? "voice.helpText", language);
}

export class PageAnnouncementTracker {
  private currentPath: string | null = null;
  private started = false;

  enter(pathname: string): boolean {
    if (this.currentPath === pathname) return false;
    this.currentPath = pathname;
    this.started = false;
    return true;
  }

  markStarted(pathname: string): void {
    if (this.currentPath === pathname) this.started = true;
  }

  shouldRetry(pathname: string): boolean {
    return this.currentPath === pathname && !this.started;
  }
}
