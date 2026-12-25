import type { Lesson, ScheduleChunk } from '../types';
import { addDaysISO, ddmmyyyyToISO } from '../utils/dates';

export const RAS_BASE_URL = 'https://services.asiec.ru/ras/';
export const FILTER_GROUP_URL = 'https://services.asiec.ru/ras/filter_grup.php';
export const SCHEDULE_URL = 'https://services.asiec.ru/ras/ras.php';
export const GROUP_NAME = '9ССА251';

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const REQUEST_TIMEOUT_MS = 15000;
const MAX_RANGE_DAYS_INCLUSIVE = 14;
export const DEFAULT_CHUNK_DELAY_MS = 1200;
const DEFAULT_RATE_LIMIT_RETRY_MS = 3000;
const MAX_RETRY_AFTER_MS = 10000;

export class ScheduleHttpError extends Error {
  status: number;
  retryAfterMs: number | null;

  constructor(message: string, status: number, retryAfterMs: number | null = null) {
    super(message);
    this.name = 'ScheduleHttpError';
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headers: Headers): number | null {
  const raw = getHeaderCaseInsensitive(headers, 'retry-after');
  if (!raw) return null;
  const seconds = Number.parseInt(raw.trim(), 10);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return null;
}

function collapseSpaces(value: string): string {
  return value.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

function makeSlug(value: string): string {
  return collapseSpaces(value)
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toCleanString(value: unknown): string {
  if (typeof value === 'string') return collapseSpaces(value);
  if (value == null) return '';
  return collapseSpaces(String(value));
}

/**
 * Parses `"3 (11:30 - 13:00)"` into structured pair info.
 */
function parseParaInfo(rawText: string): {
  paraNumber: number;
  startTime: string;
  endTime: string;
  timeRange: string;
} {
  const cleaned = collapseSpaces(rawText);
  const fullMatch = cleaned.match(/(\d+)\s*\(\s*(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})\s*\)/);
  if (fullMatch) {
    const paraNumber = Number.parseInt(fullMatch[1], 10);
    const startTime = fullMatch[2].padStart(5, '0');
    const endTime = fullMatch[3].padStart(5, '0');
    return {
      paraNumber,
      startTime,
      endTime,
      timeRange: `${startTime} - ${endTime}`,
    };
  }

  const numMatch = cleaned.match(/(\d+)/);
  const timeMatch = cleaned.match(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/);
  const paraNumber = numMatch ? Number.parseInt(numMatch[1], 10) : 0;
  const startTime = timeMatch ? timeMatch[1].padStart(5, '0') : '';
  const endTime = timeMatch ? timeMatch[2].padStart(5, '0') : '';
  return {
    paraNumber,
    startTime,
    endTime,
    timeRange: startTime && endTime ? `${startTime} - ${endTime}` : cleaned,
  };
}

/**
 * Reads a response header case-insensitively across RN Android/iOS and Node Headers implementations.
 */
export function getHeaderCaseInsensitive(headers: Headers, targetName: string): string | null {
  const lower = targetName.toLowerCase();
  const direct = headers.get(targetName) ?? headers.get(lower);
  if (direct !== null) return direct;

  let matched: string | null = null;
  headers.forEach((value, key) => {
    if (matched === null && key.toLowerCase() === lower) {
      matched = value;
    }
  });
  return matched;
}

/**
 * Extracts the `RAS_VIEW` cookie value from `Set-Cookie` headers.
 */
export function extractRasViewCookie(headers: Headers): string | null {
  const headersWithGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };

  if (typeof headersWithGetSetCookie.getSetCookie === 'function') {
    const cookieList = headersWithGetSetCookie.getSetCookie();
    for (const entry of cookieList) {
      const match = entry.match(/(?:^|[,;\s])RAS_VIEW=([^;,\s]+)/i);
      if (match?.[1]) return match[1];
    }
  }

  const rawSetCookie = getHeaderCaseInsensitive(headers, 'set-cookie');
  if (!rawSetCookie) return null;

  const match = rawSetCookie.match(/(?:^|[,;\s])RAS_VIEW=([^;,\s]+)/i);
  return match?.[1] ?? null;
}

/**
 * Extracts the initial `ras-view` CSRF/session token from step 1 HTML.
 */
export function extractInitialRasViewToken(html: string): string | null {
  const primaryMatch = html.match(/<meta\s+name="ras-view"\s+content="([^"]+)"/i);
  if (primaryMatch?.[1]) return primaryMatch[1];

  const fallbackMatch = html.match(
    /<meta[^>]*name=["']ras-view["'][^>]*content=["']([^"']+)["'][^>]*>/i
  );
  if (fallbackMatch?.[1]) return fallbackMatch[1];

  const reversedMatch = html.match(
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']ras-view["'][^>]*>/i
  );
  return reversedMatch?.[1] ?? null;
}

/**
 * Extracts the session-specific `<option value="...">` ID for the given group name from step 2 HTML.
 */
export function extractGroupValue(html: string, groupName = GROUP_NAME): string | null {
  const escaped = escapeRegExp(groupName);
  const regex = new RegExp(
    `<option[^>]*value="([^"]+)"[^>]*>[^<]*${escaped}[^<]*<\\/option>`,
    'i'
  );
  const match = html.match(regex);
  if (match?.[1]) return match[1];

  const singleQuoteRegex = new RegExp(
    `<option[^>]*value=["']([^"']+)["'][^>]*>[^<]*${escaped}[^<]*<\\/option>`,
    'i'
  );
  return html.match(singleQuoteRegex)?.[1] ?? null;
}

/**
 * Splits `[startDateISO, endDateISO]` into inclusive chunks of at most `maxDaysInclusive` days
 * (API returns HTTP 422 for ranges longer than 14 days inclusive).
 */
export function splitDateRangeIntoChunks(
  startDateISO: string,
  endDateISO: string,
  maxDaysInclusive = MAX_RANGE_DAYS_INCLUSIVE
): { start: string; end: string }[] {
  if (!startDateISO || !endDateISO || startDateISO > endDateISO) {
    return [];
  }

  const maxDelta = Math.max(0, maxDaysInclusive - 1);
  const chunks: { start: string; end: string }[] = [];
  let cursor = startDateISO;

  while (cursor <= endDateISO) {
    const candidateEnd = addDaysISO(cursor, maxDelta);
    const chunkEnd = candidateEnd <= endDateISO ? candidateEnd : endDateISO;
    chunks.push({ start: cursor, end: chunkEnd });
    cursor = addDaysISO(chunkEnd, 1);
  }

  return chunks;
}

/**
 * Parses the JSON array-of-arrays returned by `https://services.asiec.ru/ras/ras.php`
 * into a date-indexed map `{ [dateISO]: Lesson[] }`.
 *
 * Expected row format (8 strings):
 * `[dateLabel, paraAndTime, subgroup, subject, group, teacher, room, building]`
 */
export function parseScheduleJson(payload: unknown): Record<string, Lesson[]> {
  if (!Array.isArray(payload)) {
    throw new Error('Некорректный формат ответа расписания (ожидался JSON-массив)');
  }

  const days: Record<string, Lesson[]> = {};
  const idCounts = new Map<string, number>();

  for (const row of payload) {
    if (!Array.isArray(row) || row.length < 4) {
      continue;
    }

    const dayLabel = toCleanString(row[0]);
    const dateISO = ddmmyyyyToISO(dayLabel);
    if (!dateISO) {
      continue;
    }

    const paraRaw = toCleanString(row[1]);
    const { paraNumber, startTime, endTime, timeRange } = parseParaInfo(paraRaw);

    const subgroup = toCleanString(row[2]);
    const subject = toCleanString(row[3]);
    if (!subject) {
      continue;
    }

    const group = toCleanString(row[4]) || GROUP_NAME;
    const teacher = toCleanString(row[5]);
    const room = toCleanString(row[6]);
    const building = toCleanString(row[7]);

    if (!days[dateISO]) {
      days[dateISO] = [];
    }

    const baseId = `${dateISO}__p${paraNumber}__${makeSlug(subject)}__${makeSlug(subgroup || 'all')}`;
    const seenCount = idCounts.get(baseId) ?? 0;
    idCounts.set(baseId, seenCount + 1);
    const id = seenCount === 0 ? baseId : `${baseId}__${seenCount + 1}`;

    days[dateISO].push({
      id,
      dateISO,
      dayLabel,
      paraNumber,
      startTime,
      endTime,
      timeRange,
      subgroup,
      subject,
      group,
      teacher,
      room,
      building,
    });
  }

  return days;
}

function mergeParsedDays(
  target: Record<string, Lesson[]>,
  incoming: Record<string, Lesson[]>
): void {
  const existingIds = new Set<string>();
  for (const lessons of Object.values(target)) {
    for (const lesson of lessons) {
      existingIds.add(lesson.id);
    }
  }

  for (const [dateISO, lessons] of Object.entries(incoming)) {
    if (!target[dateISO]) {
      target[dateISO] = [];
    }
    for (const lesson of lessons) {
      if (existingIds.has(lesson.id)) {
        continue;
      }
      existingIds.add(lesson.id);
      target[dateISO].push(lesson);
    }
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildAjaxHeaders(
  rasViewToken: string,
  rasViewCookie: string,
  accept?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': BROWSER_USER_AGENT,
    'X-Ras-View': rasViewToken,
    'X-Requested-With': 'XMLHttpRequest',
    Origin: 'https://services.asiec.ru',
    Referer: RAS_BASE_URL,
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    Cookie: `RAS_VIEW=${rasViewCookie}`,
  };
  if (accept) {
    headers.Accept = accept;
  }
  return headers;
}

export interface FetchChunksOptions {
  /** Called immediately after each chunk succeeds so data can be saved incrementally. */
  onChunkLoaded?: (
    chunk: ScheduleChunk,
    chunkDays: Record<string, Lesson[]>
  ) => Promise<void> | void;
  /** Delay between sequential chunk requests (defaults to 1200ms to avoid HTTP 429). */
  delayMs?: number;
  /** Number of retries per chunk when HTTP 429 is returned (defaults to 1). */
  maxRateLimitRetries?: number;
  /** Backoff delay used when HTTP 429 response lacks a Retry-After header. */
  rateLimitBackoffMs?: number;
}

export interface FetchChunksResult {
  days: Record<string, Lesson[]>;
  succeededChunks: ScheduleChunk[];
  failedChunks: ScheduleChunk[];
  lastError: Error | null;
  rateLimited: boolean;
}

/**
 * Fetches an ordered list of <=14-day chunks within a single 3-step session:
 * - Saves each chunk immediately via `onChunkLoaded`.
 * - Spaces requests politely and backs off on HTTP 429.
 * - Stops early on HTTP 429 / network failure and returns remaining chunks in `failedChunks`.
 */
export async function fetchScheduleChunks(
  chunks: ScheduleChunk[],
  options: FetchChunksOptions = {}
): Promise<FetchChunksResult> {
  const {
    onChunkLoaded,
    delayMs = DEFAULT_CHUNK_DELAY_MS,
    maxRateLimitRetries = 1,
    rateLimitBackoffMs = DEFAULT_RATE_LIMIT_RETRY_MS,
  } = options;

  if (chunks.length === 0) {
    return {
      days: {},
      succeededChunks: [],
      failedChunks: [],
      lastError: null,
      rateLimited: false,
    };
  }

  // Step 1: Initial GET to obtain RAS_VIEW cookie and starting ras-view token
  const initRes = await fetchWithTimeout(RAS_BASE_URL, {
    method: 'GET',
    credentials: 'omit',
    headers: {
      'User-Agent': BROWSER_USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });

  if (!initRes.ok) {
    throw new ScheduleHttpError(
      `HTTP ${initRes.status} на /ras/`,
      initRes.status,
      parseRetryAfterMs(initRes.headers)
    );
  }

  let rasViewCookie = extractRasViewCookie(initRes.headers);
  const initHtml = await initRes.text();
  let rasViewToken =
    extractInitialRasViewToken(initHtml) ??
    getHeaderCaseInsensitive(initRes.headers, 'x-ras-view');

  if (!rasViewCookie) {
    throw new Error('Не удалось получить cookie RAS_VIEW от сервера расписания');
  }
  if (!rasViewToken) {
    throw new Error('Не удалось получить токен ras-view от сервера расписания');
  }

  // Step 2: Load group list for the session and refresh X-Ras-View token
  const filterRes = await fetchWithTimeout(FILTER_GROUP_URL, {
    method: 'POST',
    credentials: 'omit',
    headers: buildAjaxHeaders(rasViewToken, rasViewCookie),
    body: 'ras=grup&proof=',
  });

  if (!filterRes.ok) {
    throw new ScheduleHttpError(
      `HTTP ${filterRes.status} на filter_grup.php`,
      filterRes.status,
      parseRetryAfterMs(filterRes.headers)
    );
  }

  const updatedCookieStep2 = extractRasViewCookie(filterRes.headers);
  if (updatedCookieStep2) {
    rasViewCookie = updatedCookieStep2;
  }

  const updatedTokenStep2 = getHeaderCaseInsensitive(filterRes.headers, 'x-ras-view');
  if (updatedTokenStep2) {
    rasViewToken = updatedTokenStep2;
  }

  const filterHtml = await filterRes.text();
  const groupId = extractGroupValue(filterHtml, GROUP_NAME);
  if (!groupId) {
    throw new Error(`Группа ${GROUP_NAME} не найдена в ответе filter_grup.php`);
  }

  // Step 3: Fetch each <= 14-day chunk sequentially, saving progress after every chunk
  const resultDays: Record<string, Lesson[]> = {};
  const succeededChunks: ScheduleChunk[] = [];
  const failedChunks: ScheduleChunk[] = [];
  let lastError: Error | null = null;
  let rateLimited = false;

  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    if (i > 0 && delayMs > 0) {
      await sleep(delayMs);
    }

    const formBody =
      `gruppa=${encodeURIComponent(groupId)}` +
      `&prepod=` +
      `&auditoria=` +
      `&calendar=${encodeURIComponent(chunk.start)}` +
      `&calendar2=${encodeURIComponent(chunk.end)}` +
      `&ras=GRUP` +
      `&proof=`;

    let chunkDays: Record<string, Lesson[]> | null = null;
    let chunkError: Error | null = null;
    let chunkRateLimited = false;

    for (let attempt = 0; attempt <= maxRateLimitRetries; attempt += 1) {
      try {
        const rasRes = await fetchWithTimeout(SCHEDULE_URL, {
          method: 'POST',
          credentials: 'omit',
          headers: buildAjaxHeaders(
            rasViewToken,
            rasViewCookie,
            'application/json, text/javascript, */*; q=0.01'
          ),
          body: formBody,
        });

        const rotatedCookie = extractRasViewCookie(rasRes.headers);
        if (rotatedCookie) {
          rasViewCookie = rotatedCookie;
        }
        const rotatedToken = getHeaderCaseInsensitive(rasRes.headers, 'x-ras-view');
        if (rotatedToken) {
          rasViewToken = rotatedToken;
        }

        if (!rasRes.ok) {
          const retryAfterMs = parseRetryAfterMs(rasRes.headers);
          if (rasRes.status === 429 && attempt < maxRateLimitRetries) {
            await sleep(retryAfterMs ?? rateLimitBackoffMs);
            continue;
          }
          chunkRateLimited = rasRes.status === 429;
          throw new ScheduleHttpError(
            `HTTP ${rasRes.status} на ras.php (${chunk.start}..${chunk.end})`,
            rasRes.status,
            retryAfterMs
          );
        }

        const rawText = await rasRes.text();
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawText);
        } catch {
          throw new Error('Сервер расписания вернул некорректный JSON');
        }

        chunkDays = parseScheduleJson(parsedJson);
        chunkError = null;
        break;
      } catch (err) {
        chunkError = err instanceof Error ? err : new Error(String(err));
        break;
      }
    }

    if (chunkDays !== null) {
      succeededChunks.push(chunk);
      mergeParsedDays(resultDays, chunkDays);
      if (onChunkLoaded) {
        await onChunkLoaded(chunk, chunkDays);
      }
      continue;
    }

    lastError = chunkError;
    if (chunkRateLimited) {
      rateLimited = true;
      // Stop immediately on 429 and queue this + all remaining chunks for later retry
      failedChunks.push(...chunks.slice(i));
      break;
    }

    const isFatalNetworkError =
      chunkError !== null &&
      (chunkError.name === 'AbortError' ||
        (chunkError.name !== 'ScheduleHttpError' && /fetch failed|network/i.test(chunkError.message)));

    if (isFatalNetworkError) {
      failedChunks.push(...chunks.slice(i));
      break;
    }

    failedChunks.push(chunk);
  }

  return {
    days: resultDays,
    succeededChunks,
    failedChunks,
    lastError,
    rateLimited,
  };
}

/**
 * Convenience wrapper for fetching a single date range.
 */
export async function fetchParsedSchedule(
  startDateISO: string,
  endDateISO: string,
  options?: FetchChunksOptions
): Promise<Record<string, Lesson[]>> {
  const chunks = splitDateRangeIntoChunks(startDateISO, endDateISO, MAX_RANGE_DAYS_INCLUSIVE);
  const result = await fetchScheduleChunks(chunks, options);
  if (result.failedChunks.length > 0 && result.lastError) {
    throw result.lastError;
  }
  return result.days;
}
