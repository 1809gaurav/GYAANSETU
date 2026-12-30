import assert from "node:assert/strict";
import { test } from "node:test";
import {
  STUDY_ACTIVITY_STORAGE_KEY,
  STUDY_IDLE_TIMEOUT_MS,
  STUDY_STREAK_THRESHOLD_MS,
  StudyActivityRecorder,
  clearStudyActivity,
  createStudyCalendarWeeks,
  getStudyDateKey,
  readStudyActivity,
  recordStudyTime,
  summarizeStudyActivity,
} from "../client/src/lib/study-stats";
import type { StudyActivityStorage } from "../client/src/lib/study-stats";

function createMemoryStorage(): StudyActivityStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("active study time stops after five idle minutes", () => {
  const storage = createMemoryStorage();
  const recorder = new StudyActivityRecorder(storage);
  const start = new Date(2026, 11, 25, 12).getTime();

  recorder.registerInteraction(start);
  recorder.tick(start + STUDY_IDLE_TIMEOUT_MS);
  recorder.tick(start + STUDY_IDLE_TIMEOUT_MS + 60_000);

  const activity = readStudyActivity(storage);
  assert.equal(
    activity.millisecondsByDay[getStudyDateKey(new Date(start))],
    STUDY_IDLE_TIMEOUT_MS,
  );
});

test("read-aloud time counts while idle and the page is hidden", () => {
  const storage = createMemoryStorage();
  const recorder = new StudyActivityRecorder(storage);
  const start = new Date(2026, 11, 25, 12).getTime();

  recorder.setReadAloudActive(true, start, false);
  recorder.tick(start + 60_000, false);
  recorder.setReadAloudActive(false, start + 60_000, false);

  assert.equal(
    readStudyActivity(storage).millisecondsByDay[
      getStudyDateKey(new Date(start))
    ],
    60_000,
  );
});

test("study time is split across local calendar days", () => {
  const storage = createMemoryStorage();
  const start = new Date(2026, 11, 25, 23, 59).getTime();

  recordStudyTime(start, start + 2 * 60_000, storage);

  const activity = readStudyActivity(storage);
  assert.equal(activity.millisecondsByDay["2026-12-25"], 60_000);
  assert.equal(activity.millisecondsByDay["2026-12-26"], 60_000);
});

test("summary uses the last 7 and 30 days and a 10-minute streak threshold", () => {
  const now = new Date(2026, 11, 25, 12);
  const today = getStudyDateKey(now);
  const yesterday = getStudyDateKey(new Date(2026, 11, 24, 12));
  const eightDaysAgo = getStudyDateKey(new Date(2026, 11, 17, 12));
  const activity = {
    version: 1 as const,
    millisecondsByDay: {
      [today]: STUDY_STREAK_THRESHOLD_MS,
      [yesterday]: STUDY_STREAK_THRESHOLD_MS,
      [eightDaysAgo]: 5 * 60_000,
    },
  };

  const summary = summarizeStudyActivity(activity, now);
  assert.equal(summary.todayMilliseconds, STUDY_STREAK_THRESHOLD_MS);
  assert.equal(summary.last7DaysMilliseconds, 2 * STUDY_STREAK_THRESHOLD_MS);
  assert.equal(
    summary.last30DaysMilliseconds,
    2 * STUDY_STREAK_THRESHOLD_MS + 5 * 60_000,
  );
  assert.equal(summary.currentStreakDays, 2);
  assert.equal(summary.longestStreakDays, 2);
});

test("calendar contains real dates and stays empty without recorded activity", () => {
  const now = new Date(2026, 11, 25, 12);
  const weeks = createStudyCalendarWeeks(
    { version: 1, millisecondsByDay: {} },
    now,
  );
  const days = weeks.flat().filter((day) => day !== null);

  assert.ok(days.length >= 365);
  assert.equal(days[days.length - 1]?.date, getStudyDateKey(now));
  assert.ok(days.every((day) => day?.milliseconds === 0));
});

test("Clear Data removes only the device study activity record", () => {
  const storage = createMemoryStorage();
  storage.setItem(
    STUDY_ACTIVITY_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      millisecondsByDay: { "2026-12-25": 60_000 },
    }),
  );

  clearStudyActivity(storage);

  assert.equal(storage.getItem(STUDY_ACTIVITY_STORAGE_KEY), null);
});
