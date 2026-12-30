import { useEffect, useMemo, useState } from "react";
import {
  STUDY_ACTIVITY_ERROR_EVENT,
  STUDY_ACTIVITY_STORAGE_KEY,
  STUDY_ACTIVITY_UPDATED_EVENT,
  STUDY_READ_ALOUD_EVENT,
  StudyActivityRecorder,
  createStudyCalendarWeeks,
  notifyStudyActivityError,
  readStudyActivity,
  summarizeStudyActivity,
} from "@/lib/study-stats";
import type {
  StudyActivity,
  StudyCalendarWeek,
  StudySummary,
} from "@/lib/study-stats";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown study data error";
}

export function useStudyActivityTracker(): void {
  useEffect(() => {
    const recorder = new StudyActivityRecorder(window.localStorage);
    const isVisible = () => document.visibilityState === "visible";
    const reportError = (error: unknown) => {
      const message = getErrorMessage(error);
      console.error("Could not record device study activity:", error);
      notifyStudyActivityError(message);
    };
    const registerInteraction = () => {
      try {
        recorder.registerInteraction(Date.now(), isVisible());
      } catch (error) {
        reportError(error);
      }
    };
    const recordElapsedTime = () => {
      try {
        recorder.tick(Date.now(), isVisible());
      } catch (error) {
        reportError(error);
      }
    };
    const handleReadAloud = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (typeof detail !== "boolean") return;
      try {
        recorder.setReadAloudActive(detail, Date.now(), isVisible());
      } catch (error) {
        reportError(error);
      }
    };

    document.addEventListener("pointerdown", registerInteraction, {
      passive: true,
    });
    document.addEventListener("pointermove", registerInteraction, {
      passive: true,
    });
    document.addEventListener("keydown", registerInteraction);
    document.addEventListener("input", registerInteraction);
    document.addEventListener("wheel", registerInteraction, { passive: true });
    document.addEventListener("visibilitychange", recordElapsedTime);
    window.addEventListener(STUDY_READ_ALOUD_EVENT, handleReadAloud);
    const intervalId = window.setInterval(recordElapsedTime, 10_000);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("pointerdown", registerInteraction);
      document.removeEventListener("pointermove", registerInteraction);
      document.removeEventListener("keydown", registerInteraction);
      document.removeEventListener("input", registerInteraction);
      document.removeEventListener("wheel", registerInteraction);
      document.removeEventListener("visibilitychange", recordElapsedTime);
      window.removeEventListener(STUDY_READ_ALOUD_EVENT, handleReadAloud);
    };
  }, []);
}

export function useStudyStats(): {
  loading: boolean;
  error: string | null;
  summary: StudySummary | null;
  calendarWeeks: StudyCalendarWeek[];
} {
  const [activity, setActivity] = useState<StudyActivity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const loadActivity = () => {
      try {
        setActivity(readStudyActivity(window.localStorage));
        setError(null);
      } catch (loadError) {
        setActivity(null);
        setError(getErrorMessage(loadError));
      } finally {
        setLoading(false);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STUDY_ACTIVITY_STORAGE_KEY) loadActivity();
    };
    const handleActivityError = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Could not save study activity on this device.",
      );
    };

    loadActivity();
    window.addEventListener("storage", handleStorage);
    window.addEventListener(STUDY_ACTIVITY_UPDATED_EVENT, loadActivity);
    window.addEventListener(STUDY_ACTIVITY_ERROR_EVENT, handleActivityError);
    const clockIntervalId = window.setInterval(
      () => setNow(new Date()),
      60_000,
    );

    return () => {
      window.clearInterval(clockIntervalId);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STUDY_ACTIVITY_UPDATED_EVENT, loadActivity);
      window.removeEventListener(
        STUDY_ACTIVITY_ERROR_EVENT,
        handleActivityError,
      );
    };
  }, []);

  const summary = useMemo(
    () => (activity ? summarizeStudyActivity(activity, now) : null),
    [activity, now],
  );
  const calendarWeeks = useMemo(
    () => (activity ? createStudyCalendarWeeks(activity, now) : []),
    [activity, now],
  );

  return { loading, error, summary, calendarWeeks };
}
