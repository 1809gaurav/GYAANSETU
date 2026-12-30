import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  formatStudyDate,
  formatStudyDuration,
  getStudyActivityLevel,
} from "@/lib/study-stats";
import type { StudyCalendarDay, StudyCalendarWeek } from "@/lib/study-stats";

interface StudyActivityCalendarProps {
  weeks: StudyCalendarWeek[];
}

const WEEKDAYS = [
  { short: "Sun", full: "Sunday" },
  { short: "Mon", full: "Monday" },
  { short: "Tue", full: "Tuesday" },
  { short: "Wed", full: "Wednesday" },
  { short: "Thu", full: "Thursday" },
  { short: "Fri", full: "Friday" },
  { short: "Sat", full: "Saturday" },
] as const;

const ACTIVITY_COLORS = [
  "bg-muted",
  "bg-primary/25",
  "bg-primary/50",
  "bg-primary/75",
  "bg-primary",
] as const;

export default function StudyActivityCalendar({
  weeks,
}: StudyActivityCalendarProps) {
  const days = useMemo(
    () => weeks.flat().filter((day): day is StudyCalendarDay => day !== null),
    [weeks],
  );
  const dateIndexes = useMemo(
    () => new Map(days.map((day, index) => [day.date, index])),
    [days],
  );
  const cells = useRef(new Map<string, HTMLDivElement>());
  const latestDate = days.length > 0 ? days[days.length - 1].date : "";
  const [focusedDateState, setFocusedDate] = useState("");
  const [selectedDateState, setSelectedDate] = useState("");
  const focusedDate = dateIndexes.has(focusedDateState)
    ? focusedDateState
    : latestDate;
  const selectedDate = dateIndexes.has(selectedDateState)
    ? selectedDateState
    : latestDate;
  const selectedDay = days[dateIndexes.get(selectedDate) ?? -1];
  const recentActiveDays = days.filter((day) => day.milliseconds > 0).length;
  const recentStudyTime = days.reduce(
    (total, day) => total + day.milliseconds,
    0,
  );

  const focusCalendarDay = (day: StudyCalendarDay) => {
    setFocusedDate(day.date);
    setSelectedDate(day.date);
    cells.current.get(day.date)?.focus();
  };

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    day: StudyCalendarDay,
  ) => {
    const index = dateIndexes.get(day.date);
    if (index === undefined) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelectedDate(day.date);
      return;
    }

    const dayOfWeek = new Date(`${day.date}T12:00:00`).getDay();
    const offsets: Record<string, number> = {
      ArrowLeft: -7,
      ArrowRight: 7,
      ArrowUp: -1,
      ArrowDown: 1,
      Home: -dayOfWeek,
      End: 6 - dayOfWeek,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();

    const nextDay = days[index + offset];
    if (nextDay) focusCalendarDay(nextDay);
  };

  return (
    <div className="space-y-3">
      <p id="study-calendar-summary" className="text-sm text-muted-foreground">
        Study activity summary: {recentActiveDays} active days and{" "}
        {formatStudyDuration(recentStudyTime)} over the displayed year. Activity
        is saved on this device only.
      </p>
      <div
        className="overflow-x-auto pb-2"
        data-testid="study-calendar-scroll-area"
      >
        <div
          className="space-y-1"
          role="grid"
          aria-label="Study activity calendar"
          aria-describedby="study-calendar-summary"
          data-testid="study-calendar"
        >
          {WEEKDAYS.map((weekday, weekdayIndex) => (
            <div
              key={weekday.full}
              className="grid items-center gap-1"
              role="row"
              aria-rowindex={weekdayIndex + 1}
              style={{
                gridTemplateColumns: `2rem repeat(${weeks.length}, 0.75rem)`,
              }}
            >
              <span
                className="text-xs text-muted-foreground"
                role="rowheader"
                aria-label={weekday.full}
              >
                {weekday.short}
              </span>
              {weeks.map((week, weekIndex) => {
                const day = week[weekdayIndex];
                if (!day) {
                  return (
                    <span
                      key={`empty-${weekIndex}-${weekdayIndex}`}
                      role="gridcell"
                      aria-hidden="true"
                      className="h-3 w-3"
                    />
                  );
                }

                const durationLabel = formatStudyDuration(day.milliseconds);
                const label = `${formatStudyDate(day.date)}: ${durationLabel} studied`;
                const colorClass =
                  ACTIVITY_COLORS[getStudyActivityLevel(day.milliseconds)];

                return (
                  <div
                    key={day.date}
                    ref={(element) => {
                      if (element) cells.current.set(day.date, element);
                      else cells.current.delete(day.date);
                    }}
                    className={`h-3 w-3 cursor-pointer rounded-sm border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${colorClass}`}
                    role="gridcell"
                    aria-label={label}
                    aria-selected={selectedDate === day.date}
                    aria-colindex={weekIndex + 2}
                    tabIndex={focusedDate === day.date ? 0 : -1}
                    title={label}
                    onClick={() => {
                      setFocusedDate(day.date);
                      setSelectedDate(day.date);
                    }}
                    onFocus={() => setFocusedDate(day.date)}
                    onKeyDown={(event) => handleCellKeyDown(event, day)}
                    data-testid={`study-day-${day.date}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {selectedDay ? (
        <p
          className="text-sm"
          aria-live="polite"
          data-testid="study-day-summary"
        >
          Selected date: {formatStudyDate(selectedDay.date)} —{" "}
          {formatStudyDuration(selectedDay.milliseconds)} studied
        </p>
      ) : null}
      <div
        className="flex items-center justify-end gap-2 text-xs text-muted-foreground"
        role="group"
        aria-label="Study activity intensity legend, less to more"
      >
        <span>Less</span>
        {ACTIVITY_COLORS.map((colorClass, index) => (
          <span
            key={colorClass}
            className={`h-3 w-3 rounded-sm border border-border ${colorClass}`}
            aria-hidden="true"
            data-activity-level={index}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
