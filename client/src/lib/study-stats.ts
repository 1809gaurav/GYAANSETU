import type { AppLanguage } from "@/hooks/use-language";

export const STUDY_ACTIVITY_STORAGE_KEY = "gyansetu-v1-study-activity";
export const STUDY_ACTIVITY_UPDATED_EVENT =
  "gyansetu-v1-study-activity-updated";
export const STUDY_ACTIVITY_ERROR_EVENT = "gyansetu-v1-study-activity-error";
export const STUDY_READ_ALOUD_EVENT = "gyansetu-v1-read-aloud";
export const STUDY_IDLE_TIMEOUT_MS = 5 * 60 * 1000;
export const STUDY_STREAK_THRESHOLD_MS = 10 * 60 * 1000;

const STUDY_RECORD_INTERVAL_MS = 10 * 1000;

export interface StudyActivity {
  version: 1;
  millisecondsByDay: Record<string, number>;
}

export interface StudySummary {
  todayMilliseconds: number;
  last7DaysMilliseconds: number;
  last30DaysMilliseconds: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activeDays: number;
  totalMilliseconds: number;
}

export interface StudyCalendarDay {
  date: string;
  milliseconds: number;
}

export type StudyCalendarWeek = readonly (StudyCalendarDay | null)[];

export type StudyActivityStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function readLocalDateKey(value: string): Date {
  if (!isValidDateKey(value)) {
    throw new Error(`Invalid study activity date: ${value}`);
  }
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function getStudyDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function readStudyActivity(
  storage: StudyActivityStorage,
): StudyActivity {
  const serialized = storage.getItem(STUDY_ACTIVITY_STORAGE_KEY);
  if (serialized === null) {
    return { version: 1, millisecondsByDay: {} };
  }

  const parsed: unknown = JSON.parse(serialized);
  if (
    !isRecord(parsed) ||
    parsed.version !== 1 ||
    !isRecord(parsed.millisecondsByDay)
  ) {
    throw new Error(
      "Saved study activity is invalid; clear local data to reset it",
    );
  }

  const millisecondsByDay: Record<string, number> = {};
  for (const [date, milliseconds] of Object.entries(parsed.millisecondsByDay)) {
    if (
      !isValidDateKey(date) ||
      typeof milliseconds !== "number" ||
      !Number.isSafeInteger(milliseconds) ||
      milliseconds < 0
    ) {
      throw new Error(
        "Saved study activity is invalid; clear local data to reset it",
      );
    }
    if (milliseconds > 0) millisecondsByDay[date] = milliseconds;
  }

  return { version: 1, millisecondsByDay };
}

function notifyStudyActivityUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STUDY_ACTIVITY_UPDATED_EVENT));
  }
}

export function notifyStudyActivityError(message: string): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(STUDY_ACTIVITY_ERROR_EVENT, { detail: message }),
    );
  }
}

export function notifyReadAloudState(isActive: boolean): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(STUDY_READ_ALOUD_EVENT, { detail: isActive }),
    );
  }
}

export function recordStudyTime(
  startMilliseconds: number,
  endMilliseconds: number,
  storage: StudyActivityStorage,
): void {
  if (
    !Number.isSafeInteger(startMilliseconds) ||
    !Number.isSafeInteger(endMilliseconds) ||
    endMilliseconds < startMilliseconds
  ) {
    throw new Error("Study time must be a nonnegative time interval");
  }
  if (endMilliseconds === startMilliseconds) return;

  const activity = readStudyActivity(storage);
  const millisecondsByDay = { ...activity.millisecondsByDay };
  let cursor = startMilliseconds;

  while (cursor < endMilliseconds) {
    const date = new Date(cursor);
    const nextDay = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
    ).getTime();
    const segmentEnd = Math.min(endMilliseconds, nextDay);
    if (segmentEnd <= cursor) {
      throw new Error("Could not split study time at the local day boundary");
    }

    const dateKey = getStudyDateKey(date);
    millisecondsByDay[dateKey] =
      (millisecondsByDay[dateKey] ?? 0) + segmentEnd - cursor;
    cursor = segmentEnd;
  }

  storage.setItem(
    STUDY_ACTIVITY_STORAGE_KEY,
    JSON.stringify({ version: 1, millisecondsByDay } satisfies StudyActivity),
  );
  notifyStudyActivityUpdated();
}

export function clearStudyActivity(storage: StudyActivityStorage): void {
  storage.removeItem(STUDY_ACTIVITY_STORAGE_KEY);
  notifyStudyActivityUpdated();
}

export function replaceStudyActivity(
  activity: StudyActivity,
  storage: StudyActivityStorage,
): void {
  if (
    activity.version !== 1 ||
    !isRecord(activity.millisecondsByDay) ||
    Object.entries(activity.millisecondsByDay).some(
      ([date, milliseconds]) =>
        !isValidDateKey(date) ||
        !Number.isSafeInteger(milliseconds) ||
        milliseconds < 0,
    )
  ) {
    throw new Error("Cannot save invalid study activity");
  }

  storage.setItem(STUDY_ACTIVITY_STORAGE_KEY, JSON.stringify(activity));
  notifyStudyActivityUpdated();
}

export class StudyActivityRecorder {
  private lastInteractionAt: number | null = null;
  private lastAccountedAt: number | null = null;
  private isReadAloudActive = false;

  constructor(private readonly storage: StudyActivityStorage) {}

  registerInteraction(at: number, isVisible = true): void {
    this.validateTimestamp(at);
    if (this.lastAccountedAt === null) {
      this.lastAccountedAt = at;
    } else if (at - this.lastAccountedAt >= STUDY_RECORD_INTERVAL_MS) {
      this.tick(at, isVisible);
    }
    this.lastInteractionAt = isVisible ? at : null;
  }

  setReadAloudActive(isActive: boolean, at: number, isVisible = true): void {
    this.tick(at, isVisible);
    this.isReadAloudActive = isActive;
    if (this.lastAccountedAt === null || this.lastAccountedAt < at) {
      this.lastAccountedAt = at;
    }
    if (!isVisible && !isActive) this.lastInteractionAt = null;
  }

  tick(at: number, isVisible = true): void {
    this.validateTimestamp(at);
    if (this.lastAccountedAt === null) {
      this.lastAccountedAt = at;
      if (!isVisible && !this.isReadAloudActive) this.lastInteractionAt = null;
      return;
    }

    const start = this.lastAccountedAt;
    if (at <= start) return;
    this.lastAccountedAt = at;

    if (!isVisible && !this.isReadAloudActive) {
      this.lastInteractionAt = null;
      return;
    }

    const activeUntil = this.isReadAloudActive
      ? at
      : this.lastInteractionAt === null
        ? start
        : Math.min(at, this.lastInteractionAt + STUDY_IDLE_TIMEOUT_MS);
    if (activeUntil > start) {
      recordStudyTime(start, activeUntil, this.storage);
    }
  }

  private validateTimestamp(at: number): void {
    if (!Number.isSafeInteger(at) || at < 0) {
      throw new Error("Study activity timestamp must be a nonnegative integer");
    }
  }
}

function addLocalDays(date: Date, amount: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

function didStudyEnough(activity: StudyActivity, date: Date): boolean {
  return (
    (activity.millisecondsByDay[getStudyDateKey(date)] ?? 0) >=
    STUDY_STREAK_THRESHOLD_MS
  );
}

export function summarizeStudyActivity(
  activity: StudyActivity,
  now = new Date(),
): StudySummary {
  const todayKey = getStudyDateKey(now);
  const today = activity.millisecondsByDay[todayKey] ?? 0;

  let last7Days = 0;
  let last30Days = 0;
  for (let offset = 0; offset < 30; offset += 1) {
    const dateKey = getStudyDateKey(addLocalDays(now, -offset));
    const milliseconds = activity.millisecondsByDay[dateKey] ?? 0;
    last30Days += milliseconds;
    if (offset < 7) last7Days += milliseconds;
  }

  const qualifyingDays = Object.entries(activity.millisecondsByDay)
    .filter(([, milliseconds]) => milliseconds >= STUDY_STREAK_THRESHOLD_MS)
    .map(([date]) => date)
    .sort();
  let longestStreak = 0;
  let currentRun = 0;
  let previousDate: Date | null = null;

  for (const dateKey of qualifyingDays) {
    const date = readLocalDateKey(dateKey);
    if (
      previousDate !== null &&
      getStudyDateKey(addLocalDays(previousDate, 1)) === dateKey
    ) {
      currentRun += 1;
    } else {
      currentRun = 1;
    }
    longestStreak = Math.max(longestStreak, currentRun);
    previousDate = date;
  }

  let currentStreak = 0;
  let streakDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!didStudyEnough(activity, streakDate)) {
    streakDate = addLocalDays(streakDate, -1);
  }
  while (didStudyEnough(activity, streakDate)) {
    currentStreak += 1;
    streakDate = addLocalDays(streakDate, -1);
  }

  const dayValues = Object.values(activity.millisecondsByDay);
  return {
    todayMilliseconds: today,
    last7DaysMilliseconds: last7Days,
    last30DaysMilliseconds: last30Days,
    currentStreakDays: currentStreak,
    longestStreakDays: longestStreak,
    activeDays: dayValues.filter((milliseconds) => milliseconds > 0).length,
    totalMilliseconds: dayValues.reduce(
      (total, milliseconds) => total + milliseconds,
      0,
    ),
  };
}

export function createStudyCalendarWeeks(
  activity: StudyActivity,
  now = new Date(),
  days = 365,
): StudyCalendarWeek[] {
  if (!Number.isSafeInteger(days) || days < 1) {
    throw new Error("Study calendar requires at least one day");
  }

  const lastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const firstDay = addLocalDays(lastDay, -(days - 1));
  const firstGridDay = addLocalDays(firstDay, -firstDay.getDay());

  const weeks: Array<Array<StudyCalendarDay | null>> = [];
  for (
    let current = new Date(firstGridDay);
    current <= lastDay;
    current = addLocalDays(current, 1)
  ) {
    if (current.getDay() === 0) {
      weeks.push(Array.from({ length: 7 }, () => null));
    }
    if (current < firstDay) continue;
    weeks[weeks.length - 1][current.getDay()] = {
      date: getStudyDateKey(current),
      milliseconds: activity.millisecondsByDay[getStudyDateKey(current)] ?? 0,
    };
  }
  return weeks;
}

export function getStudyActivityLevel(milliseconds: number): 0 | 1 | 2 | 3 | 4 {
  if (milliseconds <= 0) return 0;
  if (milliseconds < 10 * 60 * 1000) return 1;
  if (milliseconds < 30 * 60 * 1000) return 2;
  if (milliseconds < 60 * 60 * 1000) return 3;
  return 4;
}

export function formatStudyDuration(
  milliseconds: number,
  language: AppLanguage = "english",
): string {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (language === "hindi") {
    return hours > 0 ? `${hours} घंटे ${minutes} मिनट` : `${totalMinutes} मिनट`;
  }
  return hours > 0 ? `${hours}h ${minutes}m` : `${totalMinutes}m`;
}

export function formatStudyDate(
  dateKey: string,
  language: AppLanguage = "english",
): string {
  const date = readLocalDateKey(dateKey);
  return new Intl.DateTimeFormat(language === "hindi" ? "hi-IN" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
