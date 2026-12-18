import * as cheerio from 'cheerio/slim';
import type { Lesson } from '../types';
import { ddmmyyyyToISO } from '../utils/dates';

export const SCHEDULE_URL = 'https://services.asiec.ru/ras/ras.php';
export const GROUP_ID = '778a9e97-79b4-11f0-9fa9-c6fea011313f';
export const GROUP_NAME = '9ССА251';

const REQUEST_TIMEOUT_MS = 15000;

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

/**
 * Parses `<div class="para-num">4 (13:20 - 14:40)</div>` into structured pair info.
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
 * Parses the HTML response returned by `https://services.asiec.ru/ras/ras.php`
 * into a date-indexed map `{ [dateISO]: Lesson[] }`.
 */
export function parseScheduleHtml(html: string): Record<string, Lesson[]> {
  const $ = cheerio.load(html);
  const days: Record<string, Lesson[]> = {};
  const idCounts = new Map<string, number>();

  let rows = $('table.schedule-table tbody tr');
  if (rows.length === 0) {
    rows = $('table.schedule-table tr');
  }

  let currentDateISO: string | null = null;
  let currentDayLabel = '';

  rows.each((_, rowEl) => {
    const $row = $(rowEl);

    if ($row.hasClass('day-header')) {
      const headerText = collapseSpaces($row.text());
      const parsedISO = ddmmyyyyToISO(headerText);
      if (parsedISO) {
        currentDateISO = parsedISO;
        currentDayLabel = headerText;
        if (!days[currentDateISO]) {
          days[currentDateISO] = [];
        }
      }
      return;
    }

    if (!currentDateISO) {
      return;
    }

    const cells = $row.find('td');
    if (cells.length < 5) {
      return;
    }

    const $td0 = cells.eq(0);
    const $td1 = cells.eq(1);
    const $td2 = cells.eq(2);
    const $td3 = cells.eq(3);
    const $td4 = cells.eq(4);

    const paraRaw = $td0.find('.para-num').first().text() || $td0.clone().children('small').remove().end().text();
    const { paraNumber, startTime, endTime, timeRange } = parseParaInfo(paraRaw);
    const subgroup = collapseSpaces($td0.find('small').text());

    const subjectCell = $td1.hasClass('subject-cell') ? $td1 : $td1.find('.subject-cell').first();
    const subject = collapseSpaces((subjectCell.length ? subjectCell : $td1).text());
    if (!subject) {
      return;
    }

    const group = collapseSpaces($td2.text()) || GROUP_NAME;
    const teacher = collapseSpaces($td3.text());

    const strongRoom = collapseSpaces($td4.find('strong').first().text());
    const building = collapseSpaces($td4.find('small').first().text());
    const room =
      strongRoom ||
      collapseSpaces($td4.clone().children('small').remove().end().text());

    const baseId = `${currentDateISO}__p${paraNumber}__${makeSlug(subject)}__${makeSlug(subgroup || 'all')}`;
    const seenCount = idCounts.get(baseId) ?? 0;
    idCounts.set(baseId, seenCount + 1);
    const id = seenCount === 0 ? baseId : `${baseId}__${seenCount + 1}`;

    days[currentDateISO].push({
      id,
      dateISO: currentDateISO,
      dayLabel: currentDayLabel,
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
  });

  return days;
}

/**
 * Fetches raw HTML schedule for group 9ССА251 in [startDateISO, endDateISO].
 */
export async function fetchScheduleHtml(
  startDateISO: string,
  endDateISO: string
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const formBody =
    `dostup=true` +
    `&gruppa=${encodeURIComponent(GROUP_ID)}` +
    `&prepod=` +
    `&auditoria=` +
    `&calendar=${encodeURIComponent(startDateISO)}` +
    `&calendar2=${encodeURIComponent(endDateISO)}` +
    `&ras=GRUP`;

  try {
    const response = await fetch(SCHEDULE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Origin: 'https://services.asiec.ru',
        Referer: 'https://services.asiec.ru/ras/',
      },
      body: formBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchParsedSchedule(
  startDateISO: string,
  endDateISO: string
): Promise<Record<string, Lesson[]>> {
  const html = await fetchScheduleHtml(startDateISO, endDateISO);
  return parseScheduleHtml(html);
}
