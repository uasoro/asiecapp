import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchScheduleChunks, ScheduleHttpError } from '../api/parser';
import type { ScheduleCache, ScheduleChunk } from '../types';
import { getTodayISO } from '../utils/dates';
import { STORAGE_KEYS } from './keys';
import {
  buildIncrementalSyncChunks,
  buildInitialSyncChunks,
  dedupeChunks,
  EMPTY_SCHEDULE_CACHE,
  mergeChunkIntoCache,
  mergeRollingCache,
} from './rollingCache';

export { mergeRollingCache };

export async function loadScheduleCache(): Promise<ScheduleCache> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SCHEDULE_CACHE);
    if (!raw) return { ...EMPTY_SCHEDULE_CACHE, days: {}, pendingChunks: [] };
    const parsed = JSON.parse(raw) as Partial<ScheduleCache>;
    return {
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      lastUpdatedISO: parsed.lastUpdatedISO ?? null,
      initialized: Boolean(parsed.initialized),
      pendingChunks: Array.isArray(parsed.pendingChunks)
        ? parsed.pendingChunks.filter(
            (c): c is ScheduleChunk =>
              Boolean(c && typeof c.start === 'string' && typeof c.end === 'string')
          )
        : [],
    };
  } catch {
    return { ...EMPTY_SCHEDULE_CACHE, days: {}, pendingChunks: [] };
  }
}

export async function saveScheduleCache(cache: ScheduleCache): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SCHEDULE_CACHE, JSON.stringify(cache));
}

export const COLLEGE_UNAVAILABLE_MESSAGE =
  'Сайт колледжа недоступен. Попробуйте отключить VPN или добавить приложение в исключения.';

export const RATE_LIMIT_MESSAGE =
  'Сервер временно ограничил запросы (429). Полученные дни сохранены, остальные добавлены в очередь.';

export interface SyncScheduleResult {
  cache: ScheduleCache;
  isOffline: boolean;
  isTimeout: boolean;
  isRateLimited: boolean;
  pendingCount: number;
  errorMessage: string | null;
}

/**
 * Synchronizes schedule progressively chunk-by-chunk:
 * - First launch: loads 14 past days first, then +30 days ahead in <=14-day chunks.
 * - Subsequent launches: retries queued chunks + refreshes [today .. today + 30].
 * - Saves each chunk immediately to AsyncStorage after it succeeds.
 * - Enqueues any failed chunk (e.g. HTTP 429 or timeout) so nothing already fetched is lost.
 */
export async function syncScheduleWithRollingCache(
  onProgress?: (updatedCache: ScheduleCache) => void
): Promise<SyncScheduleResult> {
  const existing = await loadScheduleCache();
  const todayISO = getTodayISO();
  const isInitialBackfill = !existing.initialized || Object.keys(existing.days).length === 0;

  const chunksToFetch = isInitialBackfill
    ? buildInitialSyncChunks(todayISO)
    : buildIncrementalSyncChunks(todayISO, existing.pendingChunks ?? []);

  let workingCache: ScheduleCache = existing;

  try {
    const result = await fetchScheduleChunks(chunksToFetch, {
      onChunkLoaded: async (chunk, chunkDays) => {
        workingCache = mergeChunkIntoCache(
          workingCache,
          chunk,
          chunkDays,
          todayISO,
          new Date().toISOString()
        );
        await saveScheduleCache(workingCache);
        onProgress?.(workingCache);
      },
    });

    if (result.failedChunks.length > 0) {
      workingCache = {
        ...workingCache,
        pendingChunks: dedupeChunks(result.failedChunks),
      };
      await saveScheduleCache(workingCache);
      onProgress?.(workingCache);

      const err = result.lastError;
      const isTimeout =
        err !== null &&
        (err.name === 'AbortError' || /timeout|timed out|abort/i.test(err.message));

      return {
        cache: workingCache,
        isOffline: !result.rateLimited,
        isTimeout,
        isRateLimited: result.rateLimited,
        pendingCount: workingCache.pendingChunks?.length ?? 0,
        errorMessage: result.rateLimited
          ? RATE_LIMIT_MESSAGE
          : isTimeout
            ? COLLEGE_UNAVAILABLE_MESSAGE
            : err?.message ?? COLLEGE_UNAVAILABLE_MESSAGE,
      };
    }

    // All chunks succeeded: clear queue
    if ((workingCache.pendingChunks?.length ?? 0) > 0) {
      workingCache = {
        ...workingCache,
        pendingChunks: [],
      };
      await saveScheduleCache(workingCache);
    }

    return {
      cache: workingCache,
      isOffline: false,
      isTimeout: false,
      isRateLimited: false,
      pendingCount: 0,
      errorMessage: null,
    };
  } catch (err) {
    // Failed before chunks loop (e.g. step 1 or step 2 failed with 429/timeout/network)
    const isRateLimited = err instanceof ScheduleHttpError && err.status === 429;
    const isTimeout =
      err instanceof Error &&
      (err.name === 'AbortError' || /timeout|timed out|abort/i.test(err.message));

    workingCache = {
      ...workingCache,
      pendingChunks: dedupeChunks(chunksToFetch),
    };
    await saveScheduleCache(workingCache);

    return {
      cache: workingCache,
      isOffline: !isRateLimited,
      isTimeout,
      isRateLimited,
      pendingCount: workingCache.pendingChunks?.length ?? 0,
      errorMessage: isRateLimited
        ? RATE_LIMIT_MESSAGE
        : isTimeout
          ? COLLEGE_UNAVAILABLE_MESSAGE
          : err instanceof Error
            ? err.message
            : COLLEGE_UNAVAILABLE_MESSAGE,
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
