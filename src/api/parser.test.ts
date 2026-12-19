import assert from 'node:assert/strict';
import test from 'node:test';
import { parseScheduleHtml } from './parser';
import { mergeRollingCache } from '../storage/rollingCache';
import { compareVersions } from '../utils/updates';
import type { ScheduleCache } from '../types';

const SAMPLE_HTML = `
<table class="schedule-table">
  <tbody>
    <tr class="day-header"><td colspan="5">Среда, 16.12.2026</td></tr>
    <tr>
      <td>
        <div class="para-num">4 (13:20 - 14:40)</div>
        <small>1 подгруппа · Лекция</small>
      </td>
      <td class="subject-cell">Компьютерные сети</td>
      <td>9ССА251</td>
      <td>Иванов   Сергей   Петрович</td>
      <td><strong>305</strong><small>Корпус 2</small></td>
    </tr>
    <tr>
      <td>
        <div class="para-num">5 (14:50 - 16:10)</div>
      </td>
      <td class="subject-cell">Администрирование ОС</td>
      <td>9ССА251</td>
      <td>Петрова   Анна   Николаевна</td>
      <td><strong>214</strong><small>Корпус 1</small></td>
    </tr>
    <tr class="day-header"><td colspan="5">Четверг, 17.12.2026</td></tr>
    <tr>
      <td>
        <div class="para-num">1 (08:30 - 09:50)</div>
        <small>Практика</small>
      </td>
      <td class="subject-cell">Базы данных</td>
      <td>9ССА251</td>
      <td>Сидоров  Дмитрий  Александрович</td>
      <td><strong>108</strong><small>Корпус 2</small></td>
    </tr>
  </tbody>
</table>
`;

test('parseScheduleHtml parses day headers, cells, times, rooms and collapses spaces', () => {
  const days = parseScheduleHtml(SAMPLE_HTML);

  assert.deepEqual(Object.keys(days).sort(), ['2026-12-16', '2026-12-17']);

  const dec16 = days['2026-12-16'];
  assert.equal(dec16.length, 2);
  assert.equal(dec16[0].paraNumber, 4);
  assert.equal(dec16[0].startTime, '13:20');
  assert.equal(dec16[0].endTime, '14:40');
  assert.equal(dec16[0].subgroup, '1 подгруппа · Лекция');
  assert.equal(dec16[0].subject, 'Компьютерные сети');
  assert.equal(dec16[0].group, '9ССА251');
  assert.equal(dec16[0].teacher, 'Иванов Сергей Петрович');
  assert.equal(dec16[0].room, '305');
  assert.equal(dec16[0].building, 'Корпус 2');

  assert.equal(dec16[1].paraNumber, 5);
  assert.equal(dec16[1].subgroup, '');
  assert.equal(dec16[1].teacher, 'Петрова Анна Николаевна');

  const dec17 = days['2026-12-17'];
  assert.equal(dec17.length, 1);
  assert.equal(dec17[0].startTime, '08:30');
  assert.equal(dec17[0].teacher, 'Сидоров Дмитрий Александрович');

  // Deterministic IDs across parses
  const daysSecondParse = parseScheduleHtml(SAMPLE_HTML);
  assert.equal(daysSecondParse['2026-12-16'][0].id, dec16[0].id);
});

test('mergeRollingCache preserves past archive and overwrites current/future days', () => {
  const initialDays = parseScheduleHtml(SAMPLE_HTML);
  const existing: ScheduleCache = {
    initialized: true,
    lastUpdatedISO: '2026-12-16T10:00:00.000Z',
    days: {
      '2026-12-16': initialDays['2026-12-16'], // past day relative to 2026-12-18
      '2026-12-18': initialDays['2026-12-17'], // today -> should be overwritten
      '2026-12-19': initialDays['2026-12-17'], // future -> should be cleared if absent in fresh
    },
  };

  const freshDays = {
    // Even if server sends 2026-12-16, it must NOT overwrite past archive
    '2026-12-16': [],
    '2026-12-18': [
      {
        ...initialDays['2026-12-17'][0],
        dateISO: '2026-12-18',
        subject: 'Обновлённые базы данных',
      },
    ],
  };

  const merged = mergeRollingCache(
    existing,
    freshDays,
    '2026-12-18',
    '2027-02-16',
    false,
    '2026-12-18T12:00:00.000Z'
  );

  assert.equal(merged.days['2026-12-16'].length, 2);
  assert.equal(merged.days['2026-12-16'][0].subject, 'Компьютерные сети');
  assert.equal(merged.days['2026-12-18'][0].subject, 'Обновлённые базы данных');
  assert.equal(merged.days['2026-12-19'], undefined);
});

test('compareVersions handles v-prefixes and multi-digit segments', () => {
  assert.equal(compareVersions('0.2.0', 'v0.2.0'), 0);
  assert.ok(compareVersions('0.2.0', 'v0.2.1') > 0);
  assert.ok(compareVersions('0.2.0', 'v0.10.0') > 0);
  assert.ok(compareVersions('0.2.0', '1.0.0') > 0);
  assert.ok(compareVersions('0.2.0', 'v0.1.3') < 0);
  assert.equal(compareVersions('0.2.0', 'v.0.2.0'), 0);
});
