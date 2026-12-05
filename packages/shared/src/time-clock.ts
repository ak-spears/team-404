import { z } from 'zod';

/** Every employee's hourly wage for now, in cents. One place to change it. */
export const HOURLY_WAGE_CENTS = 1200;

/** The shop's time zone. All day/week grouping happens here, whatever the server's zone is. */
export const SHOP_TIME_ZONE = 'America/Chicago';

/** A shift still open after this long is flagged on the page (never auto-closed). */
export const LONG_SHIFT_WARNING_MS = 16 * 60 * 60 * 1000;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** One clock-in/clock-out pair as orders-api returns it. `clockOutAt` is null while open. */
export const timeEntrySchema = z.object({
  id: z.int(),
  clockInAt: z.iso.datetime(),
  clockOutAt: z.iso.datetime().nullable(),
});
export type TimeEntry = z.infer<typeof timeEntrySchema>;

/** `GET /api/time-clock` -- the caller's own recent entries plus the server's clock. */
export const timeClockResponseSchema = z.object({
  now: z.iso.datetime(),
  entries: z.array(timeEntrySchema),
});
export type TimeClockResponse = z.infer<typeof timeClockResponseSchema>;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const chicagoParts = new Intl.DateTimeFormat('en-US', {
  timeZone: SHOP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
});

/** Calendar date (YYYY-MM-DD) and weekday (0 = Sunday) of `date` as seen in Chicago. */
function chicagoDate(date: Date): { key: string; weekday: number } {
  const parts = Object.fromEntries(
    chicagoParts.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return {
    key: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS.indexOf(parts.weekday as (typeof WEEKDAYS)[number]),
  };
}

/** Pure calendar arithmetic on a YYYY-MM-DD key -- no clocks, so no DST effects. */
function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** Chicago calendar day an instant falls on, e.g. "2026-11-06". */
export function shopDayKey(date: Date): string {
  return chicagoDate(date).key;
}

/** The Saturday (Chicago) that starts the Saturday-through-Friday week containing `date`. */
export function shopWeekStartKey(date: Date): string {
  const { key, weekday } = chicagoDate(date);
  const daysSinceSaturday = (weekday + 1) % 7;
  return addDays(key, -daysSinceSaturday);
}

export interface DaySummary {
  /** YYYY-MM-DD in Chicago. */
  date: string;
  workedMs: number;
}

export interface WeekSummary {
  /** The Saturday that starts the week, YYYY-MM-DD. */
  weekStart: string;
  /** The Friday that ends it, YYYY-MM-DD. */
  weekEnd: string;
  workedMs: number;
  payCents: number;
  /** Saturday through Friday, always 7 entries. */
  days: DaySummary[];
}

export interface TimeClockSummary {
  currentWeek: WeekSummary;
  /** Earlier weeks that have any time recorded, newest first. */
  pastWeeks: WeekSummary[];
  openEntry: TimeEntry | null;
  /** True when the open shift has run past LONG_SHIFT_WARNING_MS. */
  openShiftTooLong: boolean;
}

export function estimatePayCents(workedMs: number): number {
  return Math.round((workedMs / MS_PER_HOUR) * HOURLY_WAGE_CENTS);
}

function emptyWeek(weekStart: string): WeekSummary {
  return {
    weekStart,
    weekEnd: addDays(weekStart, 6),
    workedMs: 0,
    payCents: 0,
    days: Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekStart, i), workedMs: 0 })),
  };
}

/**
 * Groups entries into Saturday-Friday weeks in Chicago time. Each shift counts in full toward the
 * day (and week) it was clocked in on, even if it runs past midnight. Durations are real elapsed
 * time between the two instants, so a shift across a DST change counts the hours actually worked.
 * An open shift counts up to `now`.
 */
export function summarizeTimeEntries(entries: TimeEntry[], now: Date): TimeClockSummary {
  const weeks = new Map<string, WeekSummary>();
  const currentStart = shopWeekStartKey(now);
  weeks.set(currentStart, emptyWeek(currentStart));

  let openEntry: TimeEntry | null = null;
  for (const entry of entries) {
    const clockIn = new Date(entry.clockInAt);
    const clockOut = entry.clockOutAt ? new Date(entry.clockOutAt) : now;
    if (!entry.clockOutAt) openEntry = entry;
    const workedMs = Math.max(0, clockOut.getTime() - clockIn.getTime());

    const weekStart = shopWeekStartKey(clockIn);
    const week = weeks.get(weekStart) ?? emptyWeek(weekStart);
    weeks.set(weekStart, week);
    week.workedMs += workedMs;
    const day = week.days.find((d) => d.date === shopDayKey(clockIn));
    if (day) day.workedMs += workedMs;
  }

  for (const week of weeks.values()) week.payCents = estimatePayCents(week.workedMs);

  const pastWeeks = [...weeks.values()]
    .filter((week) => week.weekStart < currentStart && week.workedMs > 0)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));

  const openShiftTooLong =
    openEntry !== null &&
    now.getTime() - new Date(openEntry.clockInAt).getTime() > LONG_SHIFT_WARNING_MS;

  return { currentWeek: weeks.get(currentStart)!, pastWeeks, openEntry, openShiftTooLong };
}

/** "18h 45m" -- whole minutes, rounded down. */
export function formatWorked(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  return `${Math.floor(totalMinutes / 60)}h ${String(totalMinutes % 60).padStart(2, '0')}m`;
}

/** How far back orders-api needs to look to cover the current week plus a few past ones. */
export const TIME_CLOCK_HISTORY_MS = 9 * 7 * MS_PER_DAY;
