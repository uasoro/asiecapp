const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

const WEEKDAYS_FULL = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

/**
 * Parses YYYY-MM-DD into a local Date anchored at 12:00 to avoid DST shifts.
 */
export function parseISODate(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysISO(dateISO: string, deltaDays: number): string {
  const date = parseISODate(dateISO);
  date.setDate(date.getDate() + deltaDays);
  return formatDateISO(date);
}

/**
 * Converts DD.MM.YYYY (e.g. "16.12.2026") to ISO "2026-12-16".
 */
export function ddmmyyyyToISO(value: string): string | null {
  const match = value.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

export function isoToDDMM(dateISO: string): string {
  const [, m, d] = dateISO.split('-');
  return `${d}.${m}`;
}

/**
 * Returns 6 ISO dates (Mon..Sat) for the week containing `anchorISO`.
 */
export function getWeekDatesISO(anchorISO: string): string[] {
  const d = parseISODate(anchorISO);
  const jsDay = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = addDaysISO(anchorISO, diffToMonday);
  return Array.from({ length: 6 }, (_, i) => addDaysISO(monday, i));
}

export function getMondayISO(anchorISO: string): string {
  return getWeekDatesISO(anchorISO)[0];
}

export function formatDayTitle(dateISO: string): string {
  const d = parseISODate(dateISO);
  const weekday = WEEKDAYS_FULL[d.getDay()];
  const day = d.getDate();
  const month = MONTHS_GENITIVE[d.getMonth()];
  return `${weekday}, ${day} ${month}`;
}

export function formatWeekdayShort(dateISO: string): string {
  const d = parseISODate(dateISO);
  return WEEKDAYS_SHORT[d.getDay()];
}

export function formatShortDayMonth(dateISO: string): string {
  const d = parseISODate(dateISO);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatPillDate(dateISO: string): string {
  const d = parseISODate(dateISO);
  const todayYear = new Date().getFullYear();
  const base = `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]}`;
  return d.getFullYear() === todayYear ? base : `${base} ${d.getFullYear()}`;
}

export function formatWeekRangeLabel(weekDates: string[]): string {
  if (weekDates.length === 0) return '';
  const first = parseISODate(weekDates[0]);
  const last = parseISODate(weekDates[weekDates.length - 1]);
  if (first.getMonth() === last.getMonth()) {
    return `${first.getDate()}–${last.getDate()} ${MONTHS_GENITIVE[last.getMonth()]}`;
  }
  return `${first.getDate()} ${MONTHS_SHORT[first.getMonth()]} – ${last.getDate()} ${MONTHS_SHORT[last.getMonth()]}`;
}

export function formatBannerDate(dateISO: string): string {
  const d = parseISODate(dateISO);
  const weekday = WEEKDAYS_FULL[d.getDay()];
  return `${weekday}, ${isoToDDMM(dateISO)}`;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTHS_NOMINATIVE[monthIndex]} ${year}`;
}

export interface CalendarCell {
  dateISO: string;
  day: number;
  inMonth: boolean;
}

/**
 * Generates a 6-week (42-cell) Monday-first grid for the given month.
 */
export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const jsDay = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const offset = jsDay === 0 ? 6 : jsDay - 1;
  const gridStart = new Date(year, monthIndex, 1 - offset, 12, 0, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + i);
    cells.push({
      dateISO: formatDateISO(cellDate),
      day: cellDate.getDate(),
      inMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function formatTimeOfDay(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}
