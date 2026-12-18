import type { Lesson, ScheduleCache } from '../types';

export const EMPTY_SCHEDULE_CACHE: ScheduleCache = {
  days: {},
  lastUpdatedISO: null,
  initialized: false,
};

/**
 * Pure rolling-cache merger:
 * - Never overwrites past days (`dateISO < todayISO`).
 * - Replaces current and future days (`dateISO >= todayISO` within `[todayISO, rangeEndISO]`)
 *   with fresh server data, or populates `[today - 30, today + 60]` on initial backfill.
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

  // 1. Preserve past archive (< todayISO), and any dates beyond rangeEndISO
  for (const [dateISO, lessons] of Object.entries(existing.days)) {
    if (dateISO < todayISO || dateISO > rangeEndISO) {
      nextDays[dateISO] = lessons;
    }
  }

  // 2. Write fresh data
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
  };
}
