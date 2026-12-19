import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  GestureDetector,
  usePanGesture,
} from 'react-native-gesture-handler';
import {
  ActivityIndicator,
  FAB,
  IconButton,
  SegmentedButtons,
  Surface,
  Text,
} from 'react-native-paper';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { LessonCard } from '../components/LessonCard';
import { LessonDetailSheet } from '../components/LessonDetailSheet';
import { PlanFormSheet, type PlanFormInitialValues } from '../components/PlanFormSheet';
import { useAppContext } from '../context/AppContext';
import { RADIUS, SPACING } from '../theme/presets';
import type { Lesson, ScheduleViewMode } from '../types';
import {
  addDaysISO,
  formatDayTitle,
  formatWeekRangeLabel,
  formatWeekdayShort,
  getMondayISO,
  getTodayISO,
  getWeekDatesISO,
} from '../utils/dates';

export function ScheduleScreen() {
  const insets = useSafeAreaInsets();
  const {
    theme,
    scheduleCache,
    isOffline,
    isSyncing,
    syncWarningMessage,
    dismissSyncWarning,
    importantSet,
    plans,
    distinctSubjects,
    refreshSchedule,
    toggleImportantLesson,
    addPlan,
    togglePlanCompleted,
    deletePlan,
  } = useAppContext();

  const todayISO = getTodayISO();
  const [mode, setMode] = useState<ScheduleViewMode>('today');
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO);
  const [weekAnchorISO, setWeekAnchorISO] = useState<string>(todayISO);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [planFormVisible, setPlanFormVisible] = useState(false);
  const [planInitial, setPlanInitial] = useState<PlanFormInitialValues | undefined>(
    undefined
  );

  // Calm UI-thread fade + subtle slide transition without bounce/flicker
  const swipeOffset = useSharedValue(0);
  const swipeOpacity = useSharedValue(1);
  const pendingEnterDirRef = useRef<number>(0);
  const isTransitioningRef = useRef<boolean>(false);

  const animatedDayStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipeOffset.value }],
    opacity: swipeOpacity.value,
  }));

  const plansCountByLessonId = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of plans) {
      if (!p.lessonId) continue;
      map.set(p.lessonId, (map.get(p.lessonId) ?? 0) + 1);
    }
    return map;
  }, [plans]);

  const activeLessonPlans = useMemo(() => {
    if (!activeLesson) return [];
    return plans.filter((p) => p.lessonId === activeLesson.id);
  }, [activeLesson, plans]);

  const commitDayChange = useCallback((delta: number) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pendingEnterDirRef.current = delta;
    setSelectedDateISO((prev) => addDaysISO(prev, delta));
  }, []);

  // Animate new day IN only after React has committed the new date
  useEffect(() => {
    const dir = pendingEnterDirRef.current;
    if (dir === 0) return;
    pendingEnterDirRef.current = 0;
    isTransitioningRef.current = false;

    swipeOffset.set(dir * 16);
    swipeOffset.set(
      withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) })
    );
    swipeOpacity.set(
      withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) })
    );
  }, [selectedDateISO, swipeOffset, swipeOpacity]);

  const triggerDayTransition = useCallback(
    (delta: number) => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      swipeOpacity.set(
        withTiming(0, { duration: 100, easing: Easing.out(Easing.cubic) })
      );
      swipeOffset.set(
        withTiming(
          -delta * 16,
          { duration: 100, easing: Easing.out(Easing.cubic) },
          (finished) => {
            if (finished) {
              scheduleOnRN(commitDayChange, delta);
            }
          }
        )
      );
    },
    [commitDayChange, swipeOffset, swipeOpacity]
  );

  const handlePressLesson = useCallback((lesson: Lesson) => {
    setActiveLesson(lesson);
  }, []);

  const jumpToToday = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDateISO(todayISO);
    setWeekAnchorISO(todayISO);
  }, [todayISO]);

  // Smooth worklet pan gesture: fades out before committing state so old/new lists never flicker
  const panGesture = usePanGesture({
    activeOffsetX: [-20, 20],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      const clamped = Math.max(-36, Math.min(36, e.translationX * 0.25));
      swipeOffset.set(clamped);
      swipeOpacity.set(interpolate(Math.abs(clamped), [0, 36], [1, 0.82]));
    },
    onDeactivate: (e) => {
      'worklet';
      const goNext = e.translationX <= -48 || e.velocityX <= -400;
      const goPrev = e.translationX >= 48 || e.velocityX >= 400;

      if (goNext || goPrev) {
        const direction = goNext ? 1 : -1;
        swipeOpacity.set(
          withTiming(0, { duration: 105, easing: Easing.out(Easing.cubic) })
        );
        swipeOffset.set(
          withTiming(
            -direction * 18,
            { duration: 105, easing: Easing.out(Easing.cubic) },
            (finished) => {
              if (finished) {
                scheduleOnRN(commitDayChange, direction);
              }
            }
          )
        );
      } else {
        swipeOffset.set(
          withTiming(0, { duration: 140, easing: Easing.out(Easing.cubic) })
        );
        swipeOpacity.set(
          withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) })
        );
      }
    },
  });

  const selectedDayLessons = useMemo(() => {
    const list = scheduleCache.days[selectedDateISO] ?? [];
    return [...list].sort((a, b) => a.paraNumber - b.paraNumber);
  }, [scheduleCache.days, selectedDateISO]);

  const weekDates = useMemo(
    () => getWeekDatesISO(weekAnchorISO),
    [weekAnchorISO]
  );

  const isCurrentWeek = useMemo(
    () => getMondayISO(weekAnchorISO) === getMondayISO(todayISO),
    [weekAnchorISO, todayISO]
  );

  const dayHasImportant = useCallback(
    (dateISO: string) => {
      const list = scheduleCache.days[dateISO] ?? [];
      return list.some((l) => importantSet.has(l.id));
    },
    [scheduleCache.days, importantSet]
  );

  const openNoteFormFromLesson = useCallback((lesson: Lesson) => {
    setActiveLesson(null);
    setPlanInitial({
      category: 'debt',
      dueDateISO: lesson.dateISO,
      subjectName: lesson.subject,
      lessonId: lesson.id,
    });
    setTimeout(() => {
      setPlanFormVisible(true);
    }, 220);
  }, []);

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
      {/* Minimalist Top Header */}
      <View style={styles.topBar}>
        <Text variant="headlineSmall" style={styles.screenTitle}>
          Расписание
        </Text>

        <View style={styles.statusRight}>
          {isOffline && (
            <Surface
              elevation={0}
              style={[
                styles.offlineBadge,
                { backgroundColor: theme.colors.surfaceContainerHigh },
              ]}
            >
              <MaterialCommunityIcons
                name="cloud-off-outline"
                size={14}
                color={theme.colors.onSurfaceVariant}
              />
              <Text
                variant="labelSmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                Офлайн
              </Text>
            </Surface>
          )}

          {isSyncing ? (
            <View style={styles.syncSpinnerWrap}>
              <ActivityIndicator size={18} color={theme.colors.primary} />
            </View>
          ) : (
            <IconButton
              icon="refresh"
              size={22}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                void refreshSchedule();
              }}
              accessibilityLabel="Обновить расписание"
              style={styles.refreshBtn}
            />
          )}
        </View>
      </View>

      {/* Mode Switcher */}
      <View style={styles.segmentedWrap}>
        <SegmentedButtons
          value={mode}
          onValueChange={(val) => {
            void Haptics.selectionAsync();
            setMode(val as ScheduleViewMode);
          }}
          buttons={[
            { value: 'today', label: 'Сегодня', icon: 'calendar-today' },
            { value: 'week', label: 'Неделя', icon: 'calendar-week' },
          ]}
        />
      </View>

      {/* Dismissible VPN / college site unavailable banner */}
      {syncWarningMessage ? (
        <View style={styles.warningWrap}>
          <Surface
            elevation={0}
            style={[
              styles.warningBanner,
              { backgroundColor: theme.colors.errorContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="wifi-alert"
              size={20}
              color={theme.colors.onErrorContainer}
              style={styles.warningIcon}
            />
            <Text
              variant="bodySmall"
              style={[
                styles.warningText,
                { color: theme.colors.onErrorContainer },
              ]}
            >
              {syncWarningMessage}
            </Text>
            <IconButton
              icon="close"
              size={18}
              iconColor={theme.colors.onErrorContainer}
              onPress={dismissSyncWarning}
              accessibilityLabel="Закрыть предупреждение"
              style={styles.warningCloseBtn}
            />
          </Surface>
        </View>
      ) : null}

      {mode === 'today' ? (
        <View style={styles.modeBody}>
          {/* Day Navigation Row (clean arrows so full date fits on one line) */}
          <Surface
            elevation={0}
            style={[
              styles.dayNavCard,
              { backgroundColor: theme.colors.surfaceContainer },
            ]}
          >
            <IconButton
              icon="chevron-left"
              size={22}
              onPress={() => triggerDayTransition(-1)}
              accessibilityLabel="Предыдущий день"
            />

            <View style={styles.dayCenter}>
              <Text
                variant="titleMedium"
                numberOfLines={1}
                style={styles.dayHeaderText}
              >
                {formatDayTitle(selectedDateISO)}
              </Text>
              {selectedDateISO === todayISO && (
                <Text
                  variant="labelSmall"
                  style={{ color: theme.colors.primary, fontWeight: '700' }}
                >
                  Сегодня
                </Text>
              )}
            </View>

            <IconButton
              icon="chevron-right"
              size={22}
              onPress={() => triggerDayTransition(1)}
              accessibilityLabel="Следующий день"
            />
          </Surface>

          <GestureDetector gesture={panGesture}>
            <Animated.View style={[styles.flexOne, animatedDayStyle]}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {selectedDayLessons.length === 0 ? (
                  <Surface
                    elevation={0}
                    style={[
                      styles.emptyCard,
                      { backgroundColor: theme.colors.surfaceContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="calendar-blank-outline"
                      size={40}
                      color={theme.colors.onSurfaceVariant}
                    />
                    <Text variant="titleMedium" style={styles.emptyTitle}>
                      В этот день пар нет
                    </Text>
                    <Text
                      variant="bodySmall"
                      style={[
                        styles.emptySub,
                        { color: theme.colors.onSurfaceVariant },
                      ]}
                    >
                      {isOffline && !scheduleCache.initialized
                        ? 'Нет подключения к серверу. Нажмите иконку обновления сверху, когда появится сеть.'
                        : 'Свайпните влево или вправо, чтобы переключить день.'}
                    </Text>
                  </Surface>
                ) : (
                  <View style={styles.cardsList}>
                    {selectedDayLessons.map((lesson) => (
                      <LessonCard
                        key={lesson.id}
                        lesson={lesson}
                        isImportant={importantSet.has(lesson.id)}
                        attachedNotesCount={plansCountByLessonId.get(lesson.id) ?? 0}
                        onPress={handlePressLesson}
                      />
                    ))}
                  </View>
                )}
              </ScrollView>
            </Animated.View>
          </GestureDetector>

          {selectedDateISO !== todayISO && (
            <FAB
              icon="calendar-today"
              label="К сегодня"
              onPress={jumpToToday}
              style={[
                styles.todayFab,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
              color={theme.colors.onPrimaryContainer}
            />
          )}
        </View>
      ) : (
        /* Week Mode */
        <View style={styles.modeBody}>
          <Surface
            elevation={0}
            style={[
              styles.dayNavCard,
              { backgroundColor: theme.colors.surfaceContainer },
            ]}
          >
            <IconButton
              icon="chevron-left"
              size={22}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setWeekAnchorISO((prev) => addDaysISO(prev, -7));
              }}
              accessibilityLabel="Предыдущая неделя"
            />
            <View style={styles.dayCenter}>
              <Text variant="titleMedium" style={styles.dayHeaderText}>
                {formatWeekRangeLabel(weekDates)}
              </Text>
              {!isCurrentWeek ? (
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setWeekAnchorISO(todayISO);
                  }}
                >
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.primary, fontWeight: '700' }}
                  >
                    Вернуться к текущей неделе
                  </Text>
                </Pressable>
              ) : (
                <Text
                  variant="labelSmall"
                  style={{ color: theme.colors.primary, fontWeight: '700' }}
                >
                  Текущая неделя
                </Text>
              )}
            </View>
            <IconButton
              icon="chevron-right"
              size={22}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setWeekAnchorISO((prev) => addDaysISO(prev, 7));
              }}
              accessibilityLabel="Следующая неделя"
            />
          </Surface>

          {/* Compact Mon-Sat strip */}
          <View style={styles.weekStrip}>
            {weekDates.map((dISO) => {
              const isToday = dISO === todayISO;
              const hasImp = dayHasImportant(dISO);
              const dayNum = Number.parseInt(dISO.split('-')[2], 10);
              return (
                <Pressable
                  key={dISO}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedDateISO(dISO);
                    setMode('today');
                  }}
                  style={styles.weekStripItem}
                >
                  <Surface
                    elevation={0}
                    style={[
                      styles.weekStripPill,
                      {
                        backgroundColor: isToday
                          ? theme.colors.primaryContainer
                          : theme.colors.surfaceContainer,
                      },
                    ]}
                  >
                    <Text
                      variant="labelSmall"
                      style={{
                        color: isToday
                          ? theme.colors.onPrimaryContainer
                          : theme.colors.onSurfaceVariant,
                      }}
                    >
                      {formatWeekdayShort(dISO)}
                    </Text>
                    <Text
                      variant="titleSmall"
                      style={{
                        fontWeight: '700',
                        fontVariant: ['tabular-nums'],
                        color: isToday
                          ? theme.colors.onPrimaryContainer
                          : theme.colors.onSurface,
                      }}
                    >
                      {dayNum}
                    </Text>
                    <View style={styles.weekDotSlot}>
                      {hasImp && (
                        <View
                          style={[
                            styles.importantDot,
                            { backgroundColor: theme.colors.error },
                          ]}
                        />
                      )}
                    </View>
                  </Surface>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {weekDates.map((dISO) => {
              const isToday = dISO === todayISO;
              const hasImp = dayHasImportant(dISO);
              const dayLessons = [...(scheduleCache.days[dISO] ?? [])].sort(
                (a, b) => a.paraNumber - b.paraNumber
              );

              return (
                <View key={dISO} style={styles.weekDaySection}>
                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Light
                      );
                      setSelectedDateISO(dISO);
                      setMode('today');
                    }}
                  >
                    <Surface
                      elevation={0}
                      style={[
                        styles.weekDayHeader,
                        {
                          backgroundColor: isToday
                            ? theme.colors.primaryContainer
                            : theme.colors.surfaceContainer,
                        },
                      ]}
                    >
                      <View style={styles.weekDayTitleRow}>
                        <Text
                          variant="titleSmall"
                          style={{
                            fontWeight: '700',
                            color: isToday
                              ? theme.colors.onPrimaryContainer
                              : theme.colors.onSurface,
                          }}
                        >
                          {formatDayTitle(dISO)}
                        </Text>
                        {hasImp && (
                          <View
                            style={[
                              styles.importantDot,
                              { backgroundColor: theme.colors.error },
                            ]}
                          />
                        )}
                      </View>
                      <Text
                        variant="labelSmall"
                        style={{
                          color: isToday
                            ? theme.colors.onPrimaryContainer
                            : theme.colors.onSurfaceVariant,
                        }}
                      >
                        {dayLessons.length > 0
                          ? `${dayLessons.length} пар`
                          : 'Нет пар'}
                      </Text>
                    </Surface>
                  </Pressable>

                  {dayLessons.length > 0 && (
                    <View style={styles.weekDayLessons}>
                      {dayLessons.map((lesson) => (
                        <LessonCard
                          key={lesson.id}
                          lesson={lesson}
                          isImportant={importantSet.has(lesson.id)}
                          attachedNotesCount={plansCountByLessonId.get(lesson.id) ?? 0}
                          onPress={handlePressLesson}
                        />
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Lesson Interaction Bottom Sheet */}
      <LessonDetailSheet
        lesson={activeLesson}
        visible={Boolean(activeLesson)}
        isImportant={activeLesson ? importantSet.has(activeLesson.id) : false}
        attachedPlans={activeLessonPlans}
        onDismiss={() => setActiveLesson(null)}
        onToggleImportant={() => {
          if (activeLesson) {
            void toggleImportantLesson(activeLesson.id);
          }
        }}
        onAddNoteForLesson={() => {
          if (activeLesson) {
            openNoteFormFromLesson(activeLesson);
          }
        }}
        onTogglePlanCompleted={(planId) => void togglePlanCompleted(planId)}
        onDeletePlan={(planId) => void deletePlan(planId)}
      />

      {/* Quick Plan Creation Sheet from Lesson */}
      <PlanFormSheet
        visible={planFormVisible}
        initialValues={planInitial}
        subjects={distinctSubjects}
        onDismiss={() => setPlanFormVisible(false)}
        onSave={(values) => {
          void addPlan(values);
          setPlanFormVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: SPACING.sm,
    paddingRight: SPACING.xs,
    paddingBottom: SPACING.xs,
    minHeight: 48,
  },
  screenTitle: {
    fontWeight: '700',
  },
  statusRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  syncSpinnerWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtn: {
    margin: 0,
  },
  segmentedWrap: {
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  warningWrap: {
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.card,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 6,
    gap: 8,
  },
  warningIcon: {
    marginTop: 1,
  },
  warningText: {
    flex: 1,
    lineHeight: 18,
  },
  warningCloseBtn: {
    margin: 0,
  },
  modeBody: {
    flex: 1,
  },
  dayNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: RADIUS.card,
  },
  dayCenter: {
    alignItems: 'center',
    flex: 1,
  },
  dayHeaderText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
    paddingBottom: 96,
  },
  cardsList: {
    gap: SPACING.xs + 4,
  },
  emptyCard: {
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  emptyTitle: {
    fontWeight: '600',
    marginTop: 4,
  },
  emptySub: {
    textAlign: 'center',
    lineHeight: 18,
  },
  todayFab: {
    position: 'absolute',
    right: SPACING.sm,
    bottom: SPACING.sm,
    borderRadius: RADIUS.card,
  },
  weekStrip: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.sm,
    gap: 8,
    marginBottom: SPACING.xs,
  },
  weekStripItem: {
    flex: 1,
  },
  weekStripPill: {
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
  },
  weekDotSlot: {
    height: 7,
    justifyContent: 'center',
    marginTop: 2,
  },
  importantDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  weekDaySection: {
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  weekDayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 12,
    borderRadius: RADIUS.card,
  },
  weekDayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  weekDayLessons: {
    gap: SPACING.xs + 4,
  },
});
