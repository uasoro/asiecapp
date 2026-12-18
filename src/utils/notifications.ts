import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Lesson, NotificationSettings } from '../types';
import { addDaysISO, getTodayISO, parseISODate } from './dates';

const CHANNEL_ID = 'schedule-reminders';

export function configureNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannelAndPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Напоминания о парах',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#0061A4',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

function summarizeDayLessons(lessons: Lesson[]): string {
  if (lessons.length === 0) return 'По расписанию пар нет.';
  const sorted = [...lessons].sort((a, b) => a.paraNumber - b.paraNumber);
  const first = sorted[0];
  return `Пар: ${sorted.length}. Начало в ${first.startTime} (${first.subject}, каб. ${first.room || '—'}).`;
}

function buildDateTime(dateISO: string, hour: number, minute: number): Date {
  const base = parseISODate(dateISO);
  base.setHours(hour, minute, 0, 0);
  return base;
}

function parseLessonStartDate(dateISO: string, startTime: string): Date | null {
  const match = startTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  return buildDateTime(dateISO, hour, minute);
}

/**
 * Cancels previous schedule notifications and schedules upcoming ones
 * according to user settings and cached schedule days.
 */
export async function syncScheduledNotifications(
  settings: NotificationSettings,
  days: Record<string, Lesson[]>,
  importantLessonIds: string[]
): Promise<{ granted: boolean; scheduledCount: number }> {
  if (Platform.OS === 'web') {
    return { granted: false, scheduledCount: 0 };
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore in environments without notification support
  }

  if (!settings.enabled) {
    return { granted: true, scheduledCount: 0 };
  }

  const granted = await ensureChannelAndPermissions();
  if (!granted) {
    return { granted: false, scheduledCount: 0 };
  }

  const now = new Date();
  const todayISO = getTodayISO();
  const importantSet = new Set(importantLessonIds);
  let scheduledCount = 0;

  // 1. Daily schedule digests
  if (settings.dailyMode === 'once') {
    // Schedule daily repeating reminder + next 7 days concrete summaries if data exists
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Расписание 9ССА251',
        body: 'Проверь расписание пар на завтра и отмеченные задания.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: settings.dailyOnceTime.hour,
        minute: settings.dailyOnceTime.minute,
        channelId: CHANNEL_ID,
      },
    });
    scheduledCount += 1;
  } else if (settings.dailyMode === 'twice') {
    for (let offset = 0; offset <= 7; offset += 1) {
      const targetISO = addDaysISO(todayISO, offset);
      const lessons = days[targetISO] ?? [];

      // Evening reminder on the day before `targetISO`
      const eveISO = addDaysISO(targetISO, -1);
      const eveTrigger = buildDateTime(
        eveISO,
        settings.dailyEveningTime.hour,
        settings.dailyEveningTime.minute
      );
      if (eveTrigger.getTime() > now.getTime() && lessons.length > 0) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Пары завтра (9ССА251)',
            body: summarizeDayLessons(lessons),
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: eveTrigger,
            channelId: CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }

      // Morning reminder on `targetISO`
      const morningTrigger = buildDateTime(
        targetISO,
        settings.dailyMorningTime.hour,
        settings.dailyMorningTime.minute
      );
      if (morningTrigger.getTime() > now.getTime() && lessons.length > 0) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Пары сегодня (9ССА251)',
            body: summarizeDayLessons(lessons),
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: morningTrigger,
            channelId: CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }
    }
  }

  // 2. Reminders before each lesson for the upcoming 7 days
  if (settings.beforeLessonMinutes > 0) {
    for (let offset = 0; offset <= 7; offset += 1) {
      const dateISO = addDaysISO(todayISO, offset);
      const lessons = days[dateISO] ?? [];

      for (const lesson of lessons) {
        const startDate = parseLessonStartDate(dateISO, lesson.startTime);
        if (!startDate) continue;

        const triggerDate = new Date(
          startDate.getTime() - settings.beforeLessonMinutes * 60 * 1000
        );
        if (triggerDate.getTime() <= now.getTime()) continue;

        const isImportant = importantSet.has(lesson.id);
        const location = [lesson.room ? `каб. ${lesson.room}` : '', lesson.building]
          .filter(Boolean)
          .join(', ');

        await Notifications.scheduleNotificationAsync({
          content: {
            title: isImportant
              ? `Важная пара через ${settings.beforeLessonMinutes} мин`
              : `Пара ${lesson.paraNumber} через ${settings.beforeLessonMinutes} мин`,
            body: `${lesson.subject}${location ? ` • ${location}` : ''} (${lesson.startTime})`,
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            channelId: CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }
    }
  }

  return { granted: true, scheduledCount };
}
