import type { AppLanguage } from "@/hooks/use-language";

const VOICE_NAVIGATION_PATHS: Readonly<Record<string, string>> = {
  home: "/",
  "go home": "/",
  "main menu": "/",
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
  preferences: "/profile",
  प्रोफ़ाइल: "/profile",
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
  "stop",
  "stop listening",
  "quiet",
  "silence",
  "रुको",
  "बंद करो",
  "स्टॉप",
]);

const PAGE_NAMES: Readonly<Record<string, { english: string; hindi: string }>> =
  {
    "/": { english: "Home", hindi: "होम" },
    "/quiz": { english: "Quiz", hindi: "क्विज़" },
    "/results": { english: "Results", hindi: "परिणाम" },
    "/lessons": { english: "Videos", hindi: "वीडियो" },
    "/notes": { english: "Notes", hindi: "नोट्स" },
    "/analytics": { english: "Stats", hindi: "आँकड़े" },
    "/gyansarthi": { english: "GyanSarthi", hindi: "ज्ञान सारथी" },
    "/schedules": { english: "Guide", hindi: "गाइड" },
    "/profile": { english: "Profile", hindi: "प्रोफ़ाइल" },
    "/login": { english: "Sign in", hindi: "साइन इन" },
    "/register": { english: "Register", hindi: "रजिस्टर" },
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
  const page = PAGE_NAMES[route] ?? {
    english: "Page",
    hindi: "पेज",
  };
  const pageAnnouncement =
    language === "hindi"
      ? `आप ${page.hindi} पेज पर हैं। बोलने के लिए दो बार टैप करें।`
      : `${page.english} page. Double tap to speak.`;
  if (route !== "/gyansarthi" || !includeGyanSarthiSignIn) {
    return pageAnnouncement;
  }
  const signInMessage =
    language === "hindi"
      ? "GyanSarthi का उपयोग करने के लिए कृपया साइन इन करें।"
      : "Please sign in to use GyanSarthi.";
  return `${pageAnnouncement} ${signInMessage}`;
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
