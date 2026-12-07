import { and, desc, eq, gte, isNull, or, sql } from 'drizzle-orm';
import { TIME_CLOCK_HISTORY_MS, type TimeEntry } from '@crimson-copies/shared';
import type { Db } from '../db/client.postgres.js';
import { timeEntries } from '../db/schema.postgres.js';

const OPEN_SHIFT_INDEX = 'time_entries_one_open_shift_per_user';

export type ClockResult =
  | { ok: true; entry: TimeEntry }
  | { ok: false; error: 'already_clocked_in' | 'not_clocked_in' };

export interface TimeEntriesRepository {
  /** The caller's entries from roughly the last nine weeks, plus any shift still open. */
  listRecent(userId: number): Promise<{ now: Date; entries: TimeEntry[] }>;
  clockIn(userId: number): Promise<ClockResult>;
  clockOut(userId: number): Promise<ClockResult>;
}

type Row = typeof timeEntries.$inferSelect;

function toDto(row: Row): TimeEntry {
  return {
    id: row.id,
    clockInAt: row.clockInAt.toISOString(),
    clockOutAt: row.clockOutAt ? row.clockOutAt.toISOString() : null,
  };
}

/** True when `err` (or the driver error drizzle wrapped) is a unique violation on `index`. */
function isUniqueViolation(err: unknown, index: string): boolean {
  for (let e: unknown = err; e && typeof e === 'object'; e = (e as { cause?: unknown }).cause) {
    const { code, constraint } = e as { code?: string; constraint?: string };
    if (code === '23505' && (constraint === undefined || constraint === index)) return true;
  }
  return false;
}

/** Every timestamp comes from the database clock (`now()`), never from a caller. */
export function createTimeEntriesRepository(db: Db): TimeEntriesRepository {
  return {
    async listRecent(userId) {
      const result = await db.execute<{ now: string | Date }>(sql`select now() as now`);
      const serverNow = new Date(result.rows[0]!.now);
      const since = new Date(serverNow.getTime() - TIME_CLOCK_HISTORY_MS);
      const rows = await db
        .select()
        .from(timeEntries)
        .where(
          and(
            eq(timeEntries.userId, userId),
            or(gte(timeEntries.clockInAt, since), isNull(timeEntries.clockOutAt)),
          ),
        )
        .orderBy(desc(timeEntries.clockInAt));
      return { now: serverNow, entries: rows.map(toDto) };
    },

    async clockIn(userId) {
      try {
        const [row] = await db
          .insert(timeEntries)
          .values({ userId, clockInAt: sql`now()` })
          .returning();
        return { ok: true, entry: toDto(row!) };
      } catch (err) {
        if (isUniqueViolation(err, OPEN_SHIFT_INDEX)) {
          return { ok: false, error: 'already_clocked_in' };
        }
        throw err;
      }
    },

    async clockOut(userId) {
      const [row] = await db
        .update(timeEntries)
        .set({ clockOutAt: sql`now()` })
        .where(and(eq(timeEntries.userId, userId), isNull(timeEntries.clockOutAt)))
        .returning();
      return row ? { ok: true, entry: toDto(row) } : { ok: false, error: 'not_clocked_in' };
    },
  };
}
