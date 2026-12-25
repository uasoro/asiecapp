import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractGroupValue,
  extractInitialRasViewToken,
  extractRasViewCookie,
  fetchParsedSchedule,
  fetchScheduleChunks,
  parseScheduleJson,
  splitDateRangeIntoChunks,
} from './parser';
import {
  buildInitialSyncChunks,
  mergeChunkIntoCache,
  mergeRollingCache,
} from '../storage/rollingCache';
import { compareVersions } from '../utils/updates';
import type { ScheduleCache } from '../types';

const SAMPLE_JSON_ROWS: string[][] = [
  [
    'Пятница, 25.12.2026',
    '3 (11:30 - 13:00)',
    '',
    'МДК.01.02 Прикладное программирование',
    '9ССА251',
    'Тюльков  Максим   Викторович',
    '403',
    'Корпус 2',
  ],
  [
    'Пятница, 25.12.2026',
    '4 (13:20 - 14:40)',
    '1 подгруппа · Лекция',
    'Компьютерные сети',
    '9ССА251',
    'Иванов Сергей Петрович',
    '305',
    'Корпус 2',
  ],
  [
    'Суббота, 26.12.2026',
    '1 (08:30 - 09:50)',
    '',
    'Базы данных',
    '9ССА251',
    'Сидоров Дмитрий Александрович',
    '108',
    'Корпус 1',
  ],
];

test('parseScheduleJson parses 8-element JSON rows, collapses spaces, and generates deterministic IDs', () => {
  const days = parseScheduleJson(SAMPLE_JSON_ROWS);

  assert.deepEqual(Object.keys(days).sort(), ['2026-12-25', '2026-12-26']);

  const dec25 = days['2026-12-25'];
  assert.equal(dec25.length, 2);
  assert.equal(dec25[0].dayLabel, 'Пятница, 25.12.2026');
  assert.equal(dec25[0].dateISO, '2026-12-25');
  assert.equal(dec25[0].paraNumber, 3);
  assert.equal(dec25[0].startTime, '11:30');
  assert.equal(dec25[0].endTime, '13:00');
  assert.equal(dec25[0].timeRange, '11:30 - 13:00');
  assert.equal(dec25[0].subgroup, '');
  assert.equal(dec25[0].subject, 'МДК.01.02 Прикладное программирование');
  assert.equal(dec25[0].group, '9ССА251');
  assert.equal(dec25[0].teacher, 'Тюльков Максим Викторович');
  assert.equal(dec25[0].room, '403');
  assert.equal(dec25[0].building, 'Корпус 2');

  assert.equal(dec25[1].subgroup, '1 подгруппа · Лекция');
  assert.equal(dec25[1].room, '305');

  const dec26 = days['2026-12-26'];
  assert.equal(dec26.length, 1);
  assert.equal(dec26[0].startTime, '08:30');

  // Deterministic IDs across repeated parses
  const daysSecond = parseScheduleJson(SAMPLE_JSON_ROWS);
  assert.equal(daysSecond['2026-12-25'][0].id, dec25[0].id);

  // Malformed entries are ignored
  const withBadRows = parseScheduleJson([
    ...SAMPLE_JSON_ROWS,
    null,
    ['bad'],
    ['Нет даты', '1 (08:30 - 09:50)', '', 'Тест', '9ССА251', '', '', ''],
    ['Понедельник, 28.12.2026', '1 (08:30 - 09:50)', '', '', '9ССА251', '', '', ''],
  ]);
  assert.equal(Object.keys(withBadRows).length, 2);
});

test('extractors parse ras-view meta token, RAS_VIEW cookie, and session group value', () => {
  const initHtml = '<html><head><meta name="ras-view" content="tok_init_123"></head></html>';
  assert.equal(extractInitialRasViewToken(initHtml), 'tok_init_123');

  const filterHtml = `
    <select name="gruppa">
      <option value="id-other">9ИСП251</option>
      <option value="sess-group-9ssa"> 9ССА251 </option>
    </select>
  `;
  assert.equal(extractGroupValue(filterHtml, '9ССА251'), 'sess-group-9ssa');

  const headers = new Headers({
    'set-cookie': 'foo=bar; Expires=Fri, 25 Dec 2026 12:00:00 GMT, RAS_VIEW=cookie_val_xyz; Path=/; HttpOnly',
  });
  assert.equal(extractRasViewCookie(headers), 'cookie_val_xyz');
});

test('splitDateRangeIntoChunks splits ranges into <= 14-day inclusive chunks without gaps', () => {
  assert.deepEqual(splitDateRangeIntoChunks('2026-12-25', '2026-12-25'), [
    { start: '2026-12-25', end: '2026-12-25' },
  ]);

  assert.deepEqual(splitDateRangeIntoChunks('2026-12-01', '2026-12-14'), [
    { start: '2026-12-01', end: '2026-12-14' },
  ]);

  assert.deepEqual(splitDateRangeIntoChunks('2026-12-01', '2026-12-15'), [
    { start: '2026-12-01', end: '2026-12-14' },
    { start: '2026-12-15', end: '2026-12-15' },
  ]);

  // 61-day rolling sync range (today..today+60) -> 5 chunks
  const chunks61 = splitDateRangeIntoChunks('2026-12-25', '2027-02-23');
  assert.equal(chunks61.length, 5);
  assert.equal(chunks61[0].start, '2026-12-25');
  assert.equal(chunks61[0].end, '2027-01-07');
  assert.equal(chunks61[chunks61.length - 1].end, '2027-02-23');
});

test('fetchParsedSchedule executes 3-step session protocol and chunks > 14 days', async () => {
  const originalFetch = globalThis.fetch;
  const calls: { url: string; method: string; headers: Record<string, string>; body: string }[] = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = typeof init?.body === 'string' ? init.body : '';
    calls.push({ url, method, headers, body });

    if (url.endsWith('/ras/')) {
      return new Response('<meta name="ras-view" content="tok_step1">', {
        status: 200,
        headers: { 'set-cookie': 'RAS_VIEW=sess_cookie_1; Path=/; HttpOnly' },
      });
    }

    if (url.endsWith('/ras/filter_grup.php')) {
      assert.equal(headers['X-Ras-View'], 'tok_step1');
      assert.equal(headers.Cookie, 'RAS_VIEW=sess_cookie_1');
      assert.equal(body, 'ras=grup&proof=');
      return new Response('<option value="dyn_9ssa_id">9ССА251</option>', {
        status: 200,
        headers: { 'x-ras-view': 'tok_step2' },
      });
    }

    if (url.endsWith('/ras/ras.php')) {
      assert.equal(headers.Cookie, 'RAS_VIEW=sess_cookie_1');
      assert.equal(headers.Accept, 'application/json, text/javascript, */*; q=0.01');
      assert.ok(body.includes('gruppa=dyn_9ssa_id'));
      assert.ok(body.includes('ras=GRUP'));
      assert.ok(body.includes('proof='));

      if (calls.length === 3) {
        assert.equal(headers['X-Ras-View'], 'tok_step2');
        return new Response(JSON.stringify([SAMPLE_JSON_ROWS[0]]), {
          status: 200,
          headers: { 'x-ras-view': 'tok_step3_rotated' },
        });
      }

      // Second chunk must use rotated token from previous ras.php response
      assert.equal(headers['X-Ras-View'], 'tok_step3_rotated');
      return new Response(JSON.stringify([SAMPLE_JSON_ROWS[2]]), {
        status: 200,
      });
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  }) as typeof fetch;

  try {
    const days = await fetchParsedSchedule('2026-12-15', '2027-01-04'); // 21 days -> 2 chunks
    assert.equal(calls.length, 4); // GET /ras/ + POST filter_grup.php + 2x POST ras.php
    assert.equal(calls[0].method, 'GET');
    assert.ok(calls[0].headers['User-Agent']);
    assert.equal(calls[1].method, 'POST');
    assert.equal(calls[2].method, 'POST');
    assert.ok(calls[2].body.includes('calendar=2026-12-15&calendar2=2026-12-28'));
    assert.ok(calls[3].body.includes('calendar=2026-12-29&calendar2=2027-01-04'));

    assert.deepEqual(Object.keys(days).sort(), ['2026-12-25', '2026-12-26']);
    assert.equal(days['2026-12-25'][0].subject, 'МДК.01.02 Прикладное программирование');
    assert.equal(days['2026-12-26'][0].room, '108');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mergeRollingCache preserves past archive and overwrites current/future days', () => {
  const initialDays = parseScheduleJson(SAMPLE_JSON_ROWS);
  const existing: ScheduleCache = {
    initialized: true,
    lastUpdatedISO: '2026-12-25T10:00:00.000Z',
    days: {
      '2026-12-25': initialDays['2026-12-25'], // past day relative to 2026-12-26
      '2026-12-26': initialDays['2026-12-26'], // today -> should be overwritten
      '2026-12-27': initialDays['2026-12-26'], // future -> should be cleared if absent in fresh
    },
  };

  const freshDays = {
    '2026-12-25': [],
    '2026-12-26': [
      {
        ...initialDays['2026-12-26'][0],
        dateISO: '2026-12-26',
        subject: 'Обновлённые базы данных',
      },
    ],
  };

  const merged = mergeRollingCache(
    existing,
    freshDays,
    '2026-12-26',
    '2027-02-24',
    false,
    '2026-12-26T12:00:00.000Z'
  );

  assert.equal(merged.days['2026-12-25'].length, 2);
  assert.equal(merged.days['2026-12-25'][0].subject, 'МДК.01.02 Прикладное программирование');
  assert.equal(merged.days['2026-12-26'][0].subject, 'Обновлённые базы данных');
  assert.equal(merged.days['2026-12-27'], undefined);
});

test('buildInitialSyncChunks loads 14 past days first, then 30 days ahead in <=14-day chunks', () => {
  const chunks = buildInitialSyncChunks('2026-12-25');
  assert.equal(chunks.length, 4);
  assert.deepEqual(chunks[0], {
    start: '2026-12-11',
    end: '2026-12-24',
    backfillPast: true,
  });
  assert.deepEqual(chunks[1], { start: '2026-12-25', end: '2027-01-07' });
  assert.deepEqual(chunks[2], { start: '2027-01-08', end: '2027-01-21' });
  assert.deepEqual(chunks[3], { start: '2027-01-22', end: '2027-01-24' });
});

test('fetchScheduleChunks saves succeeded chunks and queues remaining chunks on HTTP 429', async () => {
  const originalFetch = globalThis.fetch;
  let rasCalls = 0;
  const savedSnapshots: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/ras/')) {
      return new Response('<meta name="ras-view" content="t1">', {
        status: 200,
        headers: { 'set-cookie': 'RAS_VIEW=c1; Path=/' },
      });
    }
    if (url.endsWith('/ras/filter_grup.php')) {
      return new Response('<option value="g1">9ССА251</option>', {
        status: 200,
        headers: { 'x-ras-view': 't2' },
      });
    }
    rasCalls += 1;
    if (rasCalls === 1) {
      return new Response(JSON.stringify([SAMPLE_JSON_ROWS[0]]), { status: 200 });
    }
    // Chunk 2 hits 429 both on initial attempt and on retry
    return new Response('Too Many Requests', { status: 429 });
  }) as typeof fetch;

  try {
    const chunks = buildInitialSyncChunks('2026-12-25');
    const result = await fetchScheduleChunks(chunks, {
      delayMs: 0,
      maxRateLimitRetries: 1,
      rateLimitBackoffMs: 0,
      onChunkLoaded: (chunk) => {
        savedSnapshots.push(`${chunk.start}..${chunk.end}`);
      },
    });

    assert.equal(result.rateLimited, true);
    assert.equal(result.succeededChunks.length, 1);
    assert.deepEqual(savedSnapshots, ['2026-12-11..2026-12-24']);
    // Chunk 2 + unfetched chunks 3 and 4 must be queued
    assert.equal(result.failedChunks.length, 3);
    assert.equal(result.failedChunks[0].start, '2026-12-25');
    assert.equal(result.failedChunks[2].end, '2027-01-24');
    assert.equal(result.days['2026-12-25'].length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mergeChunkIntoCache preserves archive, updates only target chunk, and clears queue entry', () => {
  const initialDays = parseScheduleJson(SAMPLE_JSON_ROWS);
  const existing: ScheduleCache = {
    initialized: true,
    lastUpdatedISO: '2026-12-25T10:00:00.000Z',
    days: {
      '2026-12-25': initialDays['2026-12-25'], // past day
      '2026-12-26': initialDays['2026-12-26'], // inside chunk
      '2027-01-15': initialDays['2026-12-26'], // outside chunk -> untouched
    },
    pendingChunks: [
      { start: '2026-12-26', end: '2027-01-08' },
      { start: '2027-01-09', end: '2027-01-22' },
    ],
  };

  const merged = mergeChunkIntoCache(
    existing,
    { start: '2026-12-26', end: '2027-01-08' },
    {}, // chunk returned empty -> clears 2026-12-26 only
    '2026-12-26',
    '2026-12-26T12:00:00.000Z'
  );

  assert.equal(merged.days['2026-12-25'].length, 2);
  assert.equal(merged.days['2026-12-26'], undefined);
  assert.equal(merged.days['2027-01-15'].length, 1);
  assert.deepEqual(merged.pendingChunks, [{ start: '2027-01-09', end: '2027-01-22' }]);
});

test('compareVersions handles v-prefixes and multi-digit segments', () => {
  assert.equal(compareVersions('0.2.0', 'v0.2.0'), 0);
  assert.ok(compareVersions('0.2.0', 'v0.2.1') > 0);
  assert.ok(compareVersions('0.2.0', 'v0.10.0') > 0);
  assert.ok(compareVersions('0.2.0', '1.0.0') > 0);
  assert.ok(compareVersions('0.2.0', 'v0.1.3') < 0);
  assert.equal(compareVersions('0.2.0', 'v.0.2.0'), 0);
});
