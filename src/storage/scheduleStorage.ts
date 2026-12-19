import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchParsedSchedule } from '../api/parser';
import type { ScheduleCache } from '../types';
import { addDaysISO, getTodayISO } from '../utils/dates';
import { STORAGE_KEYS } from './keys';
import { EMPTY_SCHEDULE_CACHE, mergeRollingCache } from './rollingCache';

export { mergeRollingCache };

export async function loadScheduleCache(): Promise<ScheduleCache> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SCHEDULE_CACHE);
    if (!raw) return { ...EMPTY_SCHEDULE_CACHE, days: {} };
    const parsed = JSON.parse(raw) as Partial<ScheduleCache>;
    return {
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      lastUpdatedISO: parsed.lastUpdatedISO ?? null,
      initialized: Boolean(parsed.initialized),
    };
  } catch {
    return { ...EMPTY_SCHEDULE_CACHE, days: {} };
  }
}

export async function saveScheduleCache(cache: ScheduleCache): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SCHEDULE_CACHE, JSON.stringify(cache));
}

export const COLLEGE_UNAVAILABLE_MESSAGE =
  'Сайт колледжа недоступен. Попробуйте отключить VPN или добавить приложение в исключения.';

export interface SyncScheduleResult {
  cache: ScheduleCache;
  isOffline: boolean;
  isTimeout: boolean;
  errorMessage: string | null;
}

/**
 * Synchronizes schedule with rolling cache rules:
 * - First launch (empty/uninitialized): requests [today - 30, today + 60]
 * - Subsequent launches / pull-to-refresh: requests [today, today + 60]
 * - Falls back to local cache on network/server failure.
 */
export async function syncScheduleWithRollingCache(): Promise<SyncScheduleResult> {
  const existing = await loadScheduleCache();
  const todayISO = getTodayISO();
  const isInitialBackfill = !existing.initialized || Object.keys(existing.days).length === 0;

  const startDateISO = isInitialBackfill ? addDaysISO(todayISO, -30) : todayISO;
  const endDateISO = addDaysISO(todayISO, 60);

  try {
    const freshDays = await fetchParsedSchedule(startDateISO, endDateISO);
    const updated = mergeRollingCache(
      existing,
      freshDays,
      todayISO,
      endDateISO,
      isInitialBackfill,
      new Date().toISOString()
    );
    await saveScheduleCache(updated);
    return {
      cache: updated,
      isOffline: false,
      isTimeout: false,
      errorMessage: null,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === 'AbortError' || /timeout|timed out|abort/i.test(err.message));
    const message = isTimeout
      ? COLLEGE_UNAVAILABLE_MESSAGE
      : err instanceof Error
        ? err.message
        : COLLEGE_UNAVAILABLE_MESSAGE;
    return {
      cache: existing,
      isOffline: true,
      isTimeout,
      errorMessage: message,
    };
  }
}

export function getDistinctSubjectsFromCache(cache: ScheduleCache): string[] {
  const set = new Set<string>();
  for (const lessons of Object.values(cache.days)) {
    for (const lesson of lessons) {
      if (lesson.subject) {
        set.add(lesson.subject);
      }
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
}
