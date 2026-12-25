import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, PlanItem } from '../types';
import { STORAGE_KEYS } from './keys';

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  colorPreset: 'ocean',
  appIcon: 'light',
  notifications: {
    enabled: false,
    dailyMode: 'off',
    dailyOnceTime: { hour: 20, minute: 0 },
    dailyEveningTime: { hour: 20, minute: 0 },
    dailyMorningTime: { hour: 7, minute: 30 },
    beforeLessonMinutes: 10,
  },
};

export async function loadImportantLessonIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.IMPORTANT_LESSONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveImportantLessonIds(ids: string[]): Promise<void> {
  const unique = Array.from(new Set(ids));
  await AsyncStorage.setItem(STORAGE_KEYS.IMPORTANT_LESSONS, JSON.stringify(unique));
}

export async function loadPlans(): Promise<PlanItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.PLANS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is PlanItem => Boolean(item && typeof item.id === 'string' && typeof item.title === 'string'))
      .sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export async function savePlans(plans: PlanItem[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(plans));
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      themeMode: parsed.themeMode ?? DEFAULT_SETTINGS.themeMode,
      colorPreset: parsed.colorPreset ?? DEFAULT_SETTINGS.colorPreset,
      appIcon: parsed.appIcon ?? DEFAULT_SETTINGS.appIcon,
      notifications: {
        ...DEFAULT_SETTINGS.notifications,
        ...(parsed.notifications ?? {}),
        dailyOnceTime: {
          ...DEFAULT_SETTINGS.notifications.dailyOnceTime,
          ...(parsed.notifications?.dailyOnceTime ?? {}),
        },
        dailyEveningTime: {
          ...DEFAULT_SETTINGS.notifications.dailyEveningTime,
          ...(parsed.notifications?.dailyEveningTime ?? {}),
        },
        dailyMorningTime: {
          ...DEFAULT_SETTINGS.notifications.dailyMorningTime,
          ...(parsed.notifications?.dailyMorningTime ?? {}),
        },
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}
