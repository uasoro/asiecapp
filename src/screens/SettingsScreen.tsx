import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  Divider,
  SegmentedButtons,
  Snackbar,
  Surface,
  Text,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MD3Switch } from '../components/MD3Switch';
import { TimePickerDialog } from '../components/TimePickerDialog';
import { useAppContext } from '../context/AppContext';
import { COLOR_PRESETS, RADIUS, SPACING } from '../theme/presets';
import type {
  BeforeLessonMinutes,
  ColorPresetId,
  DailyNotificationMode,
  ThemeMode,
  TimeOfDay,
} from '../types';
import { formatTimeOfDay } from '../utils/dates';

type TimeTarget = 'once' | 'evening' | 'morning' | null;

const PRESET_LIST = Object.values(COLOR_PRESETS);
const BEFORE_MINUTES_OPTIONS: BeforeLessonMinutes[] = [0, 5, 10, 15, 20];

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    theme,
    settings,
    scheduleCache,
    isSyncing,
    updateSettings,
    refreshSchedule,
    exportBackup,
    importBackup,
  } = useAppContext();

  const [timeTarget, setTimeTarget] = useState<TimeTarget>(null);
  const [snackbarMsg, setSnackbarMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'export' | 'import' | null>(null);

  const showToast = (msg: string) => setSnackbarMsg(msg);

  const handleForceRefresh = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await refreshSchedule();
    if (result.ok) {
      showToast('Расписание успешно обновлено');
    } else {
      showToast(`Офлайн-режим: ${result.error || 'сервер недоступен'}`);
    }
  };

  const handleExport = async () => {
    setBusyAction('export');
    try {
      const res = await exportBackup();
      if (res.exported) {
        showToast(`Экспорт выполнен: ${res.fileName}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка экспорта');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImport = async () => {
    setBusyAction('import');
    try {
      const imported = await importBackup();
      if (imported) {
        showToast('База заметок, долгов и важных пар восстановлена');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка импорта JSON');
    } finally {
      setBusyAction(null);
    }
  };

  const getDialogInitialTime = (): TimeOfDay => {
    if (timeTarget === 'evening') return settings.notifications.dailyEveningTime;
    if (timeTarget === 'morning') return settings.notifications.dailyMorningTime;
    return settings.notifications.dailyOnceTime;
  };

  const getDialogTitle = (): string => {
    if (timeTarget === 'evening') return 'Напоминание вечером накануне';
    if (timeTarget === 'morning') return 'Напоминание утром в день пар';
    return 'Время ежедневного напоминания';
  };

  const handleTimeConfirm = (time: TimeOfDay) => {
    const target = timeTarget;
    setTimeTarget(null);
    if (!target) return;

    void updateSettings((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        ...(target === 'once' ? { dailyOnceTime: time } : {}),
        ...(target === 'evening' ? { dailyEveningTime: time } : {}),
        ...(target === 'morning' ? { dailyMorningTime: time } : {}),
      },
    }));
  };

  const cachedDaysCount = Object.keys(scheduleCache.days).length;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.background,
          paddingTop: insets.top + SPACING.xs,
        },
      ]}
    >
      <View style={styles.topHeader}>
        <Text variant="headlineSmall" style={styles.screenTitle}>
          Настройки
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Appearance */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Оформление
        </Text>
        <Surface
          elevation={0}
          style={[
            styles.card,
            { backgroundColor: theme.colors.surfaceContainer },
          ]}
        >
          <Text variant="labelLarge" style={styles.label}>
            Тема приложения
          </Text>
          <SegmentedButtons
            value={settings.themeMode}
            onValueChange={(val) => {
              void Haptics.selectionAsync();
              void updateSettings((prev) => ({
                ...prev,
                themeMode: val as ThemeMode,
              }));
            }}
            buttons={[
              { value: 'light', label: 'Светлая' },
              { value: 'dark', label: 'OLED' },
              { value: 'system', label: 'Системная' },
            ]}
          />

          <Divider style={styles.divider} />

          <Text variant="labelLarge" style={styles.label}>
            Палитра Material You
          </Text>
          <View style={styles.presetsGrid}>
            {PRESET_LIST.map((preset) => {
              const selected = settings.colorPreset === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void updateSettings((prev) => ({
                      ...prev,
                      colorPreset: preset.id as ColorPresetId,
                    }));
                  }}
                >
                  <Surface
                    elevation={0}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: selected
                          ? theme.colors.primaryContainer
                          : theme.colors.surfaceContainerHigh,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.presetDot,
                        { backgroundColor: preset.previewColor },
                      ]}
                    />
                    <Text
                      variant="labelLarge"
                      style={{
                        color: selected
                          ? theme.colors.onPrimaryContainer
                          : theme.colors.onSurface,
                        fontWeight: selected ? '700' : '500',
                      }}
                    >
                      {preset.label}
                    </Text>
                  </Surface>
                </Pressable>
              );
            })}
          </View>
        </Surface>

        {/* Notifications */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Уведомления
        </Text>
        <Surface
          elevation={0}
          style={[
            styles.card,
            { backgroundColor: theme.colors.surfaceContainer },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text variant="titleSmall" style={styles.switchTitle}>
                Включить напоминания
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                Локальные уведомления о парах на телефоне
              </Text>
            </View>
            <MD3Switch
              value={settings.notifications.enabled}
              onValueChange={(val) => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                void updateSettings((prev) => ({
                  ...prev,
                  notifications: {
                    ...prev.notifications,
                    enabled: val,
                  },
                }));
              }}
              accessibilityLabel="Включить напоминания"
            />
          </View>

          {settings.notifications.enabled && (
            <>
              <Divider style={styles.divider} />

              <Text variant="labelLarge" style={styles.label}>
                Напоминание о парах на день
              </Text>
              <SegmentedButtons
                value={settings.notifications.dailyMode}
                onValueChange={(val) => {
                  void Haptics.selectionAsync();
                  void updateSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      dailyMode: val as DailyNotificationMode,
                    },
                  }));
                }}
                buttons={[
                  { value: 'off', label: 'Выкл' },
                  { value: 'once', label: 'Один раз' },
                  { value: 'twice', label: 'Дважды' },
                ]}
              />

              {settings.notifications.dailyMode === 'once' && (
                <View style={styles.timeButtonsRow}>
                  <Button
                    mode="outlined"
                    icon="clock-outline"
                    onPress={() => setTimeTarget('once')}
                    style={styles.timeBtn}
                  >
                    Время:{' '}
                    {formatTimeOfDay(
                      settings.notifications.dailyOnceTime.hour,
                      settings.notifications.dailyOnceTime.minute
                    )}
                  </Button>
                </View>
              )}

              {settings.notifications.dailyMode === 'twice' && (
                <View style={styles.timeButtonsCol}>
                  <Button
                    mode="outlined"
                    icon="weather-night"
                    onPress={() => setTimeTarget('evening')}
                    style={styles.timeBtn}
                  >
                    Вечером накануне:{' '}
                    {formatTimeOfDay(
                      settings.notifications.dailyEveningTime.hour,
                      settings.notifications.dailyEveningTime.minute
                    )}
                  </Button>
                  <Button
                    mode="outlined"
                    icon="weather-sunny"
                    onPress={() => setTimeTarget('morning')}
                    style={styles.timeBtn}
                  >
                    Утром в день пар:{' '}
                    {formatTimeOfDay(
                      settings.notifications.dailyMorningTime.hour,
                      settings.notifications.dailyMorningTime.minute
                    )}
                  </Button>
                </View>
              )}

              <Divider style={styles.divider} />

              <Text variant="labelLarge" style={styles.label}>
                Напоминание перед каждой парой
              </Text>
              <View style={styles.chipsRow}>
                {BEFORE_MINUTES_OPTIONS.map((mins) => (
                  <Chip
                    key={mins}
                    selected={settings.notifications.beforeLessonMinutes === mins}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      void updateSettings((prev) => ({
                        ...prev,
                        notifications: {
                          ...prev.notifications,
                          beforeLessonMinutes: mins,
                        },
                      }));
                    }}
                    showSelectedCheck
                  >
                    {mins === 0 ? 'Выкл' : `${mins} мин`}
                  </Chip>
                ))}
              </View>
            </>
          )}
        </Surface>

        {/* Data & Backup */}
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Данные и бэкап
        </Text>
        <Surface
          elevation={0}
          style={[
            styles.card,
            { backgroundColor: theme.colors.surfaceContainer },
          ]}
        >
          <View style={styles.cacheStatsRow}>
            <MaterialCommunityIcons
              name="database-outline"
              size={18}
              color={theme.colors.onSurfaceVariant}
            />
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              Дней в локальном кэше: {cachedDaysCount}
            </Text>
          </View>

          <View style={styles.backupActions}>
            <Button
              mode="contained"
              icon="refresh"
              loading={isSyncing}
              disabled={isSyncing}
              onPress={() => void handleForceRefresh()}
              style={styles.actionBtn}
            >
              Обновить расписание принудительно
            </Button>

            <Button
              mode="outlined"
              icon="export-variant"
              loading={busyAction === 'export'}
              disabled={busyAction !== null}
              onPress={() => void handleExport()}
              style={styles.actionBtn}
            >
              Экспорт базы в JSON
            </Button>

            <Button
              mode="outlined"
              icon="import"
              loading={busyAction === 'import'}
              disabled={busyAction !== null}
              onPress={() => void handleImport()}
              style={styles.actionBtn}
            >
              Импорт базы из JSON
            </Button>
          </View>
        </Surface>

        <Text
          variant="labelSmall"
          style={[
            styles.versionFooter,
            { color: theme.colors.onSurfaceVariant },
          ]}
        >
          asiecapp v.0.1.3
        </Text>
      </ScrollView>

      <TimePickerDialog
        visible={timeTarget !== null}
        title={getDialogTitle()}
        initialTime={getDialogInitialTime()}
        onDismiss={() => setTimeTarget(null)}
        onConfirm={handleTimeConfirm}
      />

      <Snackbar
        visible={Boolean(snackbarMsg)}
        onDismiss={() => setSnackbarMsg(null)}
        duration={3000}
      >
        {snackbarMsg ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topHeader: {
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  screenTitle: {
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.md + 16,
  },
  sectionTitle: {
    fontWeight: '700',
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  card: {
    borderRadius: RADIUS.card,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  label: {
    fontWeight: '600',
    marginBottom: 4,
  },
  divider: {
    marginVertical: SPACING.xs,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  presetDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontWeight: '600',
  },
  timeButtonsRow: {
    marginTop: SPACING.xs,
  },
  timeButtonsCol: {
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  timeBtn: {
    borderRadius: RADIUS.card,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  cacheStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginBottom: 4,
  },
  backupActions: {
    gap: SPACING.xs,
  },
  actionBtn: {
    borderRadius: RADIUS.card,
  },
  versionFooter: {
    textAlign: 'center',
    opacity: 0.5,
    marginTop: SPACING.md,
    fontSize: 12,
  },
});
