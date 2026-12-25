import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  COLLEGE_UNAVAILABLE_MESSAGE,
  getDistinctSubjectsFromCache,
  loadScheduleCache,
  RATE_LIMIT_MESSAGE,
  syncScheduleWithRollingCache,
} from '../storage/scheduleStorage';
import {
  DEFAULT_SETTINGS,
  loadImportantLessonIds,
  loadPlans,
  loadSettings,
  saveImportantLessonIds,
  savePlans,
  saveSettings,
} from '../storage/userDataStorage';
import { type AppTheme, buildAppTheme } from '../theme/presets';
import type { AppSettings, Lesson, PlanCategory, PlanItem, ScheduleCache } from '../types';
import { exportUserDataToJson, importUserDataFromJson } from '../utils/backup';
import { configureNotificationHandler, syncScheduledNotifications } from '../utils/notifications';

interface NewPlanInput {
  title: string;
  description?: string;
  category: PlanCategory;
  dueDateISO?: string;
  subjectName?: string;
  lessonId?: string;
}

interface AppContextValue {
  isHydrated: boolean;
  theme: AppTheme;
  isDark: boolean;
  scheduleCache: ScheduleCache;
  isOffline: boolean;
  isSyncing: boolean;
  syncError: string | null;
  syncWarningMessage: string | null;
  dismissSyncWarning: () => void;
  importantLessonIds: string[];
  importantSet: Set<string>;
  plans: PlanItem[];
  settings: AppSettings;
  distinctSubjects: string[];
  refreshSchedule: () => Promise<{ ok: boolean; error: string | null }>;
  toggleImportantLesson: (lessonId: string) => Promise<void>;
  addPlan: (input: NewPlanInput) => Promise<PlanItem>;
  updatePlan: (id: string, patch: Partial<PlanItem>) => Promise<void>;
  togglePlanCompleted: (id: string) => Promise<void>;
  deletePlan: (id: string) => Promise<void>;
  movePlanOrder: (id: string, direction: 'up' | 'down') => Promise<void>;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => Promise<void>;
  exportBackup: () => Promise<{ exported: boolean; fileName: string }>;
  importBackup: () => Promise<boolean>;
  getAllCachedLessons: () => Lesson[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [isHydrated, setIsHydrated] = useState(false);
  const [scheduleCache, setScheduleCache] = useState<ScheduleCache>({
    days: {},
    lastUpdatedISO: null,
    initialized: false,
  });
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncWarningMessage, setSyncWarningMessage] = useState<string | null>(null);
  const [importantLessonIds, setImportantLessonIds] = useState<string[]>([]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    configureNotificationHandler();
  }, []);

  const dismissSyncWarning = useCallback(() => {
    setSyncWarningMessage(null);
  }, []);

  const refreshSchedule = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await syncScheduleWithRollingCache((partialCache) => {
        setScheduleCache(partialCache);
      });
      setScheduleCache(result.cache);
      setIsOffline(result.isOffline);
      setSyncError(result.errorMessage);
      if (result.isRateLimited) {
        setSyncWarningMessage(RATE_LIMIT_MESSAGE);
      } else if (result.isOffline) {
        setSyncWarningMessage(COLLEGE_UNAVAILABLE_MESSAGE);
      } else {
        setSyncWarningMessage(null);
      }
      return { ok: !result.isOffline && !result.isRateLimited, error: result.errorMessage };
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Initial hydration from AsyncStorage, then rolling-cache network sync
  useEffect(() => {
    let active = true;
    (async () => {
      const [cachedSchedule, storedImportant, storedPlans, storedSettings] = await Promise.all([
        loadScheduleCache(),
        loadImportantLessonIds(),
        loadPlans(),
        loadSettings(),
      ]);
      if (!active) return;

      setScheduleCache(cachedSchedule);
      setImportantLessonIds(storedImportant);
      setPlans(storedPlans);
      setSettings(storedSettings);
      setIsHydrated(true);

      await refreshSchedule();
    })();

    return () => {
      active = false;
    };
  }, [refreshSchedule]);

  // Sync native color scheme once settings are hydrated so system bars match chosen theme
  useEffect(() => {
    if (!isHydrated || Platform.OS === 'web') return;
    try {
      Appearance.setColorScheme(
        settings.themeMode === 'system' ? 'unspecified' : settings.themeMode
      );
    } catch {
      // Ignore unsupported environments
    }
  }, [isHydrated, settings.themeMode]);

  // Keep scheduled local notifications in sync whenever relevant state updates
  useEffect(() => {
    if (!isHydrated) return;
    void syncScheduledNotifications(
      settings.notifications,
      scheduleCache.days,
      importantLessonIds
    );
  }, [isHydrated, settings.notifications, scheduleCache.days, importantLessonIds]);

  const isDark = useMemo(() => {
    if (settings.themeMode === 'dark') return true;
    if (settings.themeMode === 'light') return false;
    return systemScheme === 'dark';
  }, [settings.themeMode, systemScheme]);

  const theme = useMemo(
    () => buildAppTheme(settings.colorPreset, isDark),
    [settings.colorPreset, isDark]
  );

  const importantSet = useMemo(() => new Set(importantLessonIds), [importantLessonIds]);

  const distinctSubjects = useMemo(
    () => getDistinctSubjectsFromCache(scheduleCache),
    [scheduleCache]
  );

  const getAllCachedLessons = useCallback((): Lesson[] => {
    const all: Lesson[] = [];
    for (const dayLessons of Object.values(scheduleCache.days)) {
      all.push(...dayLessons);
    }
    return all;
  }, [scheduleCache.days]);

  const toggleImportantLesson = useCallback(async (lessonId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setImportantLessonIds((prev) => {
      const exists = prev.includes(lessonId);
      const next = exists ? prev.filter((id) => id !== lessonId) : [...prev, lessonId];
      void saveImportantLessonIds(next);
      return next;
    });
  }, []);

  const addPlan = useCallback(async (input: NewPlanInput): Promise<PlanItem> => {
    const created: PlanItem = {
      id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      category: input.category,
      dueDateISO: input.dueDateISO || undefined,
      subjectName: input.subjectName || undefined,
      lessonId: input.lessonId || undefined,
      completed: false,
      order: Date.now(),
      createdAtISO: new Date().toISOString(),
    };

    setPlans((prev) => {
      const minOrder = prev.reduce((min, p) => Math.min(min, p.order), 0);
      const itemWithOrder: PlanItem = { ...created, order: minOrder - 1 };
      const next = [itemWithOrder, ...prev].map((p, idx) => ({ ...p, order: idx }));
      void savePlans(next);
      return next;
    });

    return created;
  }, []);

  const updatePlan = useCallback(async (id: string, patch: Partial<PlanItem>) => {
    setPlans((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
      void savePlans(next);
      return next;
    });
  }, []);

  const togglePlanCompleted = useCallback(async (id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlans((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, completed: !p.completed } : p));
      void savePlans(next);
      return next;
    });
  }, []);

  const deletePlan = useCallback(async (id: string) => {
    setPlans((prev) => {
      const next = prev.filter((p) => p.id !== id).map((p, idx) => ({ ...p, order: idx }));
      void savePlans(next);
      return next;
    });
  }, []);

  const movePlanOrder = useCallback(async (id: string, direction: 'up' | 'down') => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlans((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const index = sorted.findIndex((p) => p.id === id);
      if (index === -1) return prev;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= sorted.length) return prev;

      const copy = [...sorted];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      const normalized = copy.map((p, idx) => ({ ...p, order: idx }));
      void savePlans(normalized);
      return normalized;
    });
  }, []);

  const updateSettings = useCallback(async (updater: (prev: AppSettings) => AppSettings) => {
    setSettings((prev) => {
      const next = updater(prev);
      void saveSettings(next);
      return next;
    });
  }, []);

  const exportBackup = useCallback(async () => {
    return exportUserDataToJson({
      importantLessonIds,
      plans,
      settings,
    });
  }, [importantLessonIds, plans, settings]);

  const importBackup = useCallback(async () => {
    const payload = await importUserDataFromJson();
    if (!payload) return false;

    setImportantLessonIds(payload.importantLessonIds);
    setPlans(payload.plans);
    await Promise.all([
      saveImportantLessonIds(payload.importantLessonIds),
      savePlans(payload.plans),
    ]);

    if (payload.settings) {
      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...payload.settings,
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(payload.settings.notifications ?? {}),
        },
      };
      setSettings(mergedSettings);
      await saveSettings(mergedSettings);
    }

    return true;
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      theme,
      isDark,
      scheduleCache,
      isOffline,
      isSyncing,
      syncError,
      syncWarningMessage,
      dismissSyncWarning,
      importantLessonIds,
      importantSet,
      plans,
      settings,
      distinctSubjects,
      refreshSchedule,
      toggleImportantLesson,
      addPlan,
      updatePlan,
      togglePlanCompleted,
      deletePlan,
      movePlanOrder,
      updateSettings,
      exportBackup,
      importBackup,
      getAllCachedLessons,
    }),
    [
      isHydrated,
      theme,
      isDark,
      scheduleCache,
      isOffline,
      isSyncing,
      syncError,
      syncWarningMessage,
      dismissSyncWarning,
      importantLessonIds,
      importantSet,
      plans,
      settings,
      distinctSubjects,
      refreshSchedule,
      toggleImportantLesson,
      addPlan,
      updatePlan,
      togglePlanCompleted,
      deletePlan,
      movePlanOrder,
      updateSettings,
      exportBackup,
      importBackup,
      getAllCachedLessons,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
