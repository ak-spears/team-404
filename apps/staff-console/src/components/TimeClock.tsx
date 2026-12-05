'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  HOURLY_WAGE_CENTS,
  LONG_SHIFT_WARNING_MS,
  SHOP_TIME_ZONE,
  estimatePayCents,
  formatWorked,
  shopDayKey,
  shopWeekStartKey,
  type TimeClockSummary,
  type WeekSummary,
} from '@crimson-copies/shared';
import { BASE_PATH } from '../lib/base-path';

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

// Day keys are plain calendar dates (already worked out in Chicago time), so format them as UTC
// noon -- that can never slide to a neighbouring day in the viewer's own time zone.
const dayLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});
const shortDate = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const fromKey = (key: string) => new Date(`${key}T12:00:00Z`);
const clockTime = new Intl.DateTimeFormat('en-US', {
  timeZone: SHOP_TIME_ZONE,
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

function weekRange(week: WeekSummary): string {
  return `${shortDate.format(fromKey(week.weekStart))} – ${shortDate.format(fromKey(week.weekEnd))}`;
}

/** "2h 14m 08s" for the running shift timer. */
function stopwatch(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function TimeClock({ summary, serverNow }: { summary: TimeClockSummary; serverNow: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Elapsed time is measured against the server's clock: the offset corrects for a browser
  // whose clock is wrong, so the timer matches what the database will record.
  const [offsetMs] = useState(() => new Date(serverNow).getTime() - Date.now());
  const [nowMs, setNowMs] = useState(() => new Date(serverNow).getTime());

  const open = summary.openEntry;
  useEffect(() => {
    if (!open) return;
    const tick = () => setNowMs(Date.now() + offsetMs);
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [open, offsetMs]);

  const serverNowMs = new Date(serverNow).getTime();
  const shiftMs = open ? nowMs - new Date(open.clockInAt).getTime() : 0;
  // The summary already counts the open shift up to serverNow; add only what has run since --
  // and only to the day/week it was clocked in on (Chicago), matching how it will be totalled.
  const sinceLoadMs = open ? Math.max(0, nowMs - serverNowMs) : 0;
  const openClockIn = open ? new Date(open.clockInAt) : null;
  const openDayKey = openClockIn ? shopDayKey(openClockIn) : null;
  const openInThisWeek =
    openClockIn !== null && shopWeekStartKey(openClockIn) === summary.currentWeek.weekStart;
  const weekMs = summary.currentWeek.workedMs + (openInThisWeek ? sinceLoadMs : 0);
  const tooLong = open !== null && (summary.openShiftTooLong || shiftMs > LONG_SHIFT_WARNING_MS);

  async function punch(action: 'clock-in' | 'clock-out') {
    setBusy(true);
    setError(null);
    try {
      // Client fetch() is not basePath-aware -- prefix so this hits /staff/api/...
      const response = await fetch(`${BASE_PATH}/api/time-clock/${action}`, { method: 'POST' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        setError(
          response.status === 401
            ? 'Your session has expired. Sign in again.'
            : (body.message ?? 'That didn’t go through. Please try again.'),
        );
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <div className="time-clock">
      <section className="card time-clock-punch">
        {open ? (
          <>
            <p className="time-clock-state">Clocked in since {clockTime.format(new Date(open.clockInAt))}</p>
            <p className="time-clock-timer" aria-live="off">
              {stopwatch(shiftMs)}
            </p>
            {tooLong && (
              <p className="error" role="alert">
                This shift has been open for more than 16 hours. If you forgot to clock out, clock
                out now and let an admin know so your hours can be corrected.
              </p>
            )}
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void punch('clock-out')}
            >
              {busy ? 'Saving…' : 'Clock Out'}
            </button>
          </>
        ) : (
          <>
            <p className="time-clock-state">You&apos;re clocked out.</p>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void punch('clock-in')}
            >
              {busy ? 'Saving…' : 'Clock In'}
            </button>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>

      <section className="admin-metrics" aria-label="This week">
        <div className="admin-metric">
          <span>This Week ({weekRange(summary.currentWeek)})</span>
          <strong>{formatWorked(weekMs)}</strong>
        </div>
        <div className="admin-metric">
          <span>Est. Pay This Week</span>
          <strong>{money(estimatePayCents(weekMs))}</strong>
        </div>
        <div className="admin-metric">
          <span>Hourly Wage</span>
          <strong>{money(HOURLY_WAGE_CENTS)}/hr</strong>
        </div>
      </section>

      <section className="card">
        <h2>This Week</h2>
        <ul className="time-clock-days">
          {summary.currentWeek.days.map((day) => (
            <li key={day.date}>
              <span>{dayLabel.format(fromKey(day.date))}</span>
              <strong>{formatWorked(day.workedMs + (day.date === openDayKey ? sinceLoadMs : 0))}</strong>
            </li>
          ))}
        </ul>
        <p className="muted">
          Estimate only: hours × {money(HOURLY_WAGE_CENTS)}/hr, before taxes. A shift that runs
          past midnight counts toward the day you clocked in.
        </p>
      </section>

      <section className="card">
        <h2>Past Weeks</h2>
        {summary.pastWeeks.length === 0 ? (
          <p className="muted">No earlier weeks yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Hours</th>
                  <th>Est. Pay</th>
                </tr>
              </thead>
              <tbody>
                {summary.pastWeeks.map((week) => (
                  <tr key={week.weekStart}>
                    <td>{weekRange(week)}</td>
                    <td>{formatWorked(week.workedMs)}</td>
                    <td>{money(week.payCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
