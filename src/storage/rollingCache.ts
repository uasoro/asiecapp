import type { Lesson, ScheduleCache, ScheduleChunk } from '../types';
import { addDaysISO } from '../utils/dates';

export const EMPTY_SCHEDULE_CACHE: ScheduleCache = {
  days: {},
  lastUpdatedISO: null,
  initialized: false,
  pendingChunks: [],
};

function chunkKey(chunk: ScheduleChunk): string {
  return `${chunk.start}__${chunk.end}`;
}

export function dedupeChunks(chunks: ScheduleChunk[]): ScheduleChunk[] {
  const seen = new Set<string>();
  const out: ScheduleChunk[] = [];
  for (const chunk of chunks) {
    if (!chunk.start || !chunk.end || chunk.start > chunk.end) continue;
    const key = chunkKey(chunk);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(chunk);
  }
  return out;
}

/**
 * Initial sync plan for a fresh install:
 * 1. First load the past 14 days (single request, archived without overwriting later)
 * 2. Then load the next 30 days in <=14-day chunks
 */
export function buildInitialSyncChunks(todayISO: string): ScheduleChunk[] {
  return [
    {
      start: addDaysISO(todayISO, -14),
      end: addDaysISO(todayISO, -1),
      backfillPast: true,
    },
    {
      start: todayISO,
      end: addDaysISO(todayISO, 13),
    },
    {
      start: addDaysISO(todayISO, 14),
      end: addDaysISO(todayISO, 27),
    },
    {
      start: addDaysISO(todayISO, 28),
      end: addDaysISO(todayISO, 30),
    },
  ];
}

/**
 * Subsequent sync plan:
 * - Refreshes [today .. today + 30] in <=14-day chunks (never overwriting archived past days)
 * - Prepends any queued failed chunks from previous runs (deduplicated)
 */
export function buildIncrementalSyncChunks(
  todayISO: string,
  pendingChunks: ScheduleChunk[] = []
): ScheduleChunk[] {
  const freshChunks: ScheduleChunk[] = [
    {
      start: todayISO,
      end: addDaysISO(todayISO, 13),
    },
    {
      start: addDaysISO(todayISO, 14),
      end: addDaysISO(todayISO, 27),
    },
    {
      start: addDaysISO(todayISO, 28),
      end: addDaysISO(todayISO, 30),
    },
  ];

  // Keep valid queued past backfills or queued future ranges first
  const activePending = pendingChunks.filter((c) => {
    if (!c.start || !c.end || c.start > c.end) return false;
    // Skip obsolete past-only non-backfill chunks
    if (!c.backfillPast && c.end < todayISO) return false;
    return true;
  });

  return dedupeChunks([...activePending, ...freshChunks]);
}

/**
 * Merges a single fetched chunk immediately into the cache:
 * - For `backfillPast` chunks, only fills missing past dates (< todayISO)
 * - For normal chunks, replaces dates inside `[max(chunk.start, todayISO), chunk.end]`
 *   while preserving all past dates `< todayISO` and all dates outside the chunk window.
 */
export function mergeChunkIntoCache(
  existing: ScheduleCache,
  chunk: ScheduleChunk,
  chunkDays: Record<string, Lesson[]>,
  todayISO: string,
  syncedAtISO: string
): ScheduleCache {
  const nextDays: Record<string, Lesson[]> = {};
  const replaceStart = chunk.start > todayISO ? chunk.start : todayISO;

  // Copy existing days, clearing only the target window being refreshed
  for (const [dateISO, lessons] of Object.entries(existing.days)) {
    if (chunk.backfillPast) {
      nextDays[dateISO] = lessons;
    } else if (dateISO < todayISO || dateISO < replaceStart || dateISO > chunk.end) {
      nextDays[dateISO] = lessons;
    }
  }

  // Write incoming days from this chunk
  for (const [dateISO, lessons] of Object.entries(chunkDays)) {
    if (chunk.backfillPast) {
      if (dateISO < todayISO && !nextDays[dateISO]) {
        nextDays[dateISO] = lessons;
      }
    } else if (dateISO >= todayISO) {
      nextDays[dateISO] = lessons;
    }
  }

  const key = chunkKey(chunk);
  const remainingPending = (existing.pendingChunks ?? []).filter(
    (c) => chunkKey(c) !== key
  );

  return {
    days: nextDays,
    lastUpdatedISO: syncedAtISO,
    initialized: true,
    pendingChunks: remainingPending,
  };
}

/**
 * Pure rolling-cache merger:
 * - Never overwrites past days (`dateISO < todayISO`).
 * - Replaces current and future days (`dateISO >= todayISO` within `[todayISO, rangeEndISO]`)
 *   with fresh server data, or populates `[today - 14, today + 30]` on initial backfill.
 */
export function mergeRollingCache(
  existing: ScheduleCache,
  freshDays: Record<string, Lesson[]>,
  todayISO: string,
  rangeEndISO: string,
  isInitialBackfill: boolean,
  syncedAtISO: string
): ScheduleCache {
  const nextDays: Record<string, Lesson[]> = {};

  for (const [dateISO, lessons] of Object.entries(existing.days)) {
    if (dateISO < todayISO || dateISO > rangeEndISO) {
      nextDays[dateISO] = lessons;
    }
  }

  for (const [dateISO, lessons] of Object.entries(freshDays)) {
    if (isInitialBackfill) {
      if (dateISO < todayISO && nextDays[dateISO]) {
        continue;
      }
      nextDays[dateISO] = lessons;
    } else if (dateISO >= todayISO) {
      nextDays[dateISO] = lessons;
    }
  }

  return {
    days: nextDays,
    lastUpdatedISO: syncedAtISO,
    initialized: true,
    pendingChunks: existing.pendingChunks ?? [],
  };
}
