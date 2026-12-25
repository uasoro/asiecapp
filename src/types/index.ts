export interface Lesson {
  /** Deterministic unique ID preserved across schedule refreshes */
  id: string;
  /** ISO date string YYYY-MM-DD */
  dateISO: string;
  /** Original header label e.g. "Среда, 16.12.2026" */
  dayLabel: string;
  /** Numeric pair index (1..8) */
  paraNumber: number;
  /** Start time HH:MM */
  startTime: string;
  /** End time HH:MM */
  endTime: string;
  /** Display time range e.g. "13:20 - 14:40" */
  timeRange: string;
  /** Optional subgroup or lesson type from <small> in td[0] */
  subgroup: string;
  /** Subject title */
  subject: string;
  /** Student group e.g. "9ССА251" */
  group: string;
  /** Cleaned teacher full name */
  teacher: string;
  /** Classroom number e.g. "305" */
  room: string;
  /** Campus / building e.g. "Корпус 2" */
  building: string;
}

export interface ScheduleChunk {
  start: string;
  end: string;
  /** True for past-archive backfill chunks (< today) that must not overwrite existing archived days */
  backfillPast?: boolean;
}

export interface ScheduleCache {
  /** Map from YYYY-MM-DD to parsed lessons for that day */
  days: Record<string, Lesson[]>;
  /** ISO timestamp of last successful network sync */
  lastUpdatedISO: string | null;
  /** Whether initial backfill was completed (at least one chunk persisted) */
  initialized: boolean;
  /** Queued date chunks to retry on the next sync (e.g. after HTTP 429 or network error) */
  pendingChunks?: ScheduleChunk[];
}

export type PlanCategory = 'debt' | 'homework' | 'plan';

export interface PlanItem {
  id: string;
  title: string;
  description?: string;
  category: PlanCategory;
  /** Optional due date in YYYY-MM-DD */
  dueDateISO?: string;
  /** Optional linked subject name from schedule */
  subjectName?: string;
  /** Optional specific lesson ID from schedule */
  lessonId?: string;
  completed: boolean;
  /** Sort order for simple list reordering */
  order: number;
  createdAtISO: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type ColorPresetId = 'ocean' | 'sage' | 'lavender' | 'amber' | 'graphite';

export type AppIconId =
  | 'dark'
  | 'light'
  | 'newyear'
  | 'amethyst'
  | 'sunset'
  | 'space'
  | 'ice'
  | 'google';

export type DailyNotificationMode = 'off' | 'once' | 'twice';

export type BeforeLessonMinutes = 0 | 5 | 10 | 15 | 20;

export interface TimeOfDay {
  hour: number;
  minute: number;
}

export interface NotificationSettings {
  enabled: boolean;
  dailyMode: DailyNotificationMode;
  dailyOnceTime: TimeOfDay;
  dailyEveningTime: TimeOfDay;
  dailyMorningTime: TimeOfDay;
  beforeLessonMinutes: BeforeLessonMinutes;
}

export interface AppSettings {
  themeMode: ThemeMode;
  colorPreset: ColorPresetId;
  appIcon: AppIconId;
  notifications: NotificationSettings;
}

export interface BackupPayload {
  version: 1;
  exportedAtISO: string;
  group: string;
  importantLessonIds: string[];
  plans: PlanItem[];
  settings?: AppSettings;
}

export type ScheduleViewMode = 'today' | 'week';
export type PlansFilter = 'all' | 'debt' | 'homework' | 'important';
export type PlansViewMode = 'telegram' | 'calendar' | 'list';
