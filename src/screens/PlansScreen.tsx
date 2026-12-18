import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Card,
  Checkbox,
  Chip,
  FAB,
  IconButton,
  SegmentedButtons,
  Surface,
  Text,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LessonCard } from '../components/LessonCard';
import { LessonDetailSheet } from '../components/LessonDetailSheet';
import { MonthCalendarGrid } from '../components/MonthCalendarGrid';
import { PlanFormSheet } from '../components/PlanFormSheet';
import { useAppContext } from '../context/AppContext';
import { RADIUS, SPACING } from '../theme/presets';
import type { Lesson, PlanItem, PlansFilter, PlansViewMode } from '../types';
import { formatPillDate, getTodayISO } from '../utils/dates';

const CATEGORY_LABEL: Record<PlanItem['category'], string> = {
  debt: 'Долг',
  homework: 'Д/З',
  plan: 'План',
};

export function PlansScreen() {
  const insets = useSafeAreaInsets();
  const {
    theme,
    plans,
    scheduleCache,
    importantSet,
    distinctSubjects,
    addPlan,
    togglePlanCompleted,
    deletePlan,
    movePlanOrder,
    toggleImportantLesson,
    getAllCachedLessons,
  } = useAppContext();

  const [filter, setFilter] = useState<PlansFilter>('all');
  const [viewMode, setViewMode] = useState<PlansViewMode>('telegram');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(getTodayISO());
  const [formVisible, setFormVisible] = useState(false);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  const allImportantLessons = useMemo(() => {
    return getAllCachedLessons()
      .filter((l) => importantSet.has(l.id))
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return a.dateISO.localeCompare(b.dateISO);
        return a.paraNumber - b.paraNumber;
      });
  }, [getAllCachedLessons, importantSet]);

  const filteredPlans = useMemo(() => {
    const sorted = [...plans].sort((a, b) => a.order - b.order);
    if (filter === 'debt') return sorted.filter((p) => p.category === 'debt');
    if (filter === 'homework') return sorted.filter((p) => p.category === 'homework');
    if (filter === 'all') return sorted;
    return [];
  }, [plans, filter]);

  const plansByLessonId = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const p of plans) {
      if (!p.lessonId) continue;
      const list = map.get(p.lessonId) ?? [];
      list.push(p);
      map.set(p.lessonId, list);
    }
    return map;
  }, [plans]);

  // Group items by date for "Telegram" pill-header view
  const telegramPlanGroups = useMemo(() => {
    const groups = new Map<string, PlanItem[]>();
    for (const item of filteredPlans) {
      const key = item.dueDateISO || '__no_date__';
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === '__no_date__') return 1;
      if (b === '__no_date__') return -1;
      return a.localeCompare(b);
    });
  }, [filteredPlans]);

  const telegramImportantGroups = useMemo(() => {
    const groups = new Map<string, Lesson[]>();
    for (const lesson of allImportantLessons) {
      const list = groups.get(lesson.dateISO) ?? [];
      list.push(lesson);
      groups.set(lesson.dateISO, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [allImportantLessons]);

  const markedPlanDates = useMemo(() => {
    const set = new Set<string>();
    for (const p of filteredPlans) {
      if (p.dueDateISO) set.add(p.dueDateISO);
    }
    return set;
  }, [filteredPlans]);

  const importantLessonDates = useMemo(() => {
    const set = new Set<string>();
    for (const l of allImportantLessons) {
      set.add(l.dateISO);
    }
    return set;
  }, [allImportantLessons]);

  const calendarDayPlans = useMemo(
    () => filteredPlans.filter((p) => p.dueDateISO === selectedCalendarDate),
    [filteredPlans, selectedCalendarDate]
  );

  const calendarDayImportantLessons = useMemo(() => {
    const dayLessons = scheduleCache.days[selectedCalendarDate] ?? [];
    return dayLessons
      .filter((l) => importantSet.has(l.id))
      .sort((a, b) => a.paraNumber - b.paraNumber);
  }, [scheduleCache.days, selectedCalendarDate, importantSet]);

  const renderPlanCard = (
    item: PlanItem,
    index: number,
    totalCount: number,
    showReorder: boolean
  ) => {
    const isDebt = item.category === 'debt';
    const badgeBg = isDebt
      ? theme.colors.errorContainer
      : item.category === 'homework'
        ? theme.colors.secondaryContainer
        : theme.colors.primaryContainer;
    const badgeColor = isDebt
      ? theme.colors.onErrorContainer
      : item.category === 'homework'
        ? theme.colors.onSecondaryContainer
        : theme.colors.onPrimaryContainer;

    return (
      <Card
        key={item.id}
        mode="contained"
        style={[
          styles.planCard,
          {
            backgroundColor: theme.colors.surfaceContainerHigh,
            opacity: item.completed ? 0.65 : 1,
          },
        ]}
      >
        <View style={styles.planRow}>
          <Checkbox
            status={item.completed ? 'checked' : 'unchecked'}
            onPress={() => void togglePlanCompleted(item.id)}
          />
          <View style={styles.planInfo}>
            <Text
              variant="titleSmall"
              style={[
                styles.planTitle,
                item.completed && styles.completedText,
              ]}
            >
              {item.title}
            </Text>
            {item.description ? (
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {item.description}
              </Text>
            ) : null}
            <View style={styles.planBadgesRow}>
              <Surface
                elevation={0}
                style={[styles.categoryBadge, { backgroundColor: badgeBg }]}
              >
                <Text
                  variant="labelSmall"
                  style={{ color: badgeColor, fontWeight: '700' }}
                >
                  {CATEGORY_LABEL[item.category]}
                </Text>
              </Surface>

              {item.subjectName ? (
                <Surface
                  elevation={0}
                  style={[
                    styles.subjectBadge,
                    { backgroundColor: theme.colors.surfaceContainerHighest },
                  ]}
                >
                  <Text
                    variant="labelSmall"
                    numberOfLines={1}
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {item.subjectName}
                  </Text>
                </Surface>
              ) : null}

              {item.dueDateISO && viewMode === 'list' ? (
                <Text
                  variant="labelSmall"
                  style={{ color: theme.colors.primary, fontWeight: '600' }}
                >
                  {formatPillDate(item.dueDateISO)}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.planActions}>
            {showReorder && (
              <View style={styles.reorderGroup}>
                <IconButton
                  icon="arrow-up"
                  size={18}
                  disabled={index === 0}
                  onPress={() => void movePlanOrder(item.id, 'up')}
                  style={styles.compactIconBtn}
                />
                <IconButton
                  icon="arrow-down"
                  size={18}
                  disabled={index === totalCount - 1}
                  onPress={() => void movePlanOrder(item.id, 'down')}
                  style={styles.compactIconBtn}
                />
              </View>
            )}
            <IconButton
              icon="delete-outline"
              size={18}
              onPress={() => void deletePlan(item.id)}
              style={styles.compactIconBtn}
            />
          </View>
        </View>
      </Card>
    );
  };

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
          Задачи
        </Text>
      </View>

      {/* Top Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroll}
        contentContainerStyle={styles.filtersContent}
      >
        {(
          [
            { key: 'all', label: 'Все' },
            { key: 'debt', label: 'Долги' },
            { key: 'homework', label: 'Д/З' },
            { key: 'important', label: 'Важные пары' },
          ] as const
        ).map((chip) => (
          <Chip
            key={chip.key}
            selected={filter === chip.key}
            onPress={() => {
              void Haptics.selectionAsync();
              setFilter(chip.key);
            }}
            showSelectedCheck
          >
            {chip.label}
          </Chip>
        ))}
      </ScrollView>

      {/* 3-Mode View Switcher */}
      <View style={styles.segmentedWrap}>
        <SegmentedButtons
          value={viewMode}
          onValueChange={(val) => {
            void Haptics.selectionAsync();
            setViewMode(val as PlansViewMode);
          }}
          buttons={[
            { value: 'telegram', label: 'По датам', icon: 'timeline-text-outline' },
            { value: 'calendar', label: 'Календарь', icon: 'calendar-month-outline' },
            { value: 'list', label: 'Список', icon: 'format-list-checks' },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {viewMode === 'telegram' && (
          filter === 'important' ? (
            telegramImportantGroups.length === 0 ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Нет важных пар"
                subtitle="Отметьте нужную пару во вкладке «Расписание» как важную."
              />
            ) : (
              telegramImportantGroups.map(([dateISO, lessons]) => (
                <View key={dateISO} style={styles.dateGroup}>
                  <View style={styles.pillCenter}>
                    <Surface
                      elevation={0}
                      style={[
                        styles.datePill,
                        { backgroundColor: theme.colors.surfaceContainerHighest },
                      ]}
                    >
                      <Text variant="labelMedium" style={styles.pillText}>
                        {formatPillDate(dateISO)}
                      </Text>
                    </Surface>
                  </View>
                  <View style={styles.groupItems}>
                    {lessons.map((lesson) => (
                      <LessonCard
                        key={lesson.id}
                        lesson={lesson}
                        isImportant
                        attachedNotesCount={(plansByLessonId.get(lesson.id) ?? []).length}
                        onPress={setActiveLesson}
                      />
                    ))}
                  </View>
                </View>
              ))
            )
          ) : telegramPlanGroups.length === 0 ? (
            <EmptyState
              icon="clipboard-check-outline"
              title="Записей пока нет"
              subtitle="Нажмите «+», чтобы добавить долг, домашнее задание или план."
            />
          ) : (
            telegramPlanGroups.map(([dateKey, items]) => (
              <View key={dateKey} style={styles.dateGroup}>
                <View style={styles.pillCenter}>
                  <Surface
                    elevation={0}
                    style={[
                      styles.datePill,
                      { backgroundColor: theme.colors.surfaceContainerHighest },
                    ]}
                  >
                    <Text variant="labelMedium" style={styles.pillText}>
                      {dateKey === '__no_date__' ? 'Без даты' : formatPillDate(dateKey)}
                    </Text>
                  </Surface>
                </View>
                <View style={styles.groupItems}>
                  {items.map((item, idx) =>
                    renderPlanCard(item, idx, items.length, false)
                  )}
                </View>
              </View>
            ))
          )
        )}

        {viewMode === 'calendar' && (
          <View style={styles.calendarSection}>
            <MonthCalendarGrid
              selectedDateISO={selectedCalendarDate}
              onSelectDate={(dateISO) => {
                void Haptics.selectionAsync();
                setSelectedCalendarDate(dateISO);
              }}
              markedDates={filter === 'important' ? undefined : markedPlanDates}
              importantDates={importantLessonDates}
            />

            <Text variant="titleMedium" style={styles.calendarDayTitle}>
              {formatPillDate(selectedCalendarDate)}
            </Text>

            {filter === 'important' ? (
              calendarDayImportantLessons.length === 0 ? (
                <EmptyState
                  icon="calendar-blank-outline"
                  title="Нет важных пар в этот день"
                  subtitle="Выберите дату с красной точкой на календаре."
                />
              ) : (
                <View style={styles.groupItems}>
                  {calendarDayImportantLessons.map((lesson) => (
                    <LessonCard
                      key={lesson.id}
                      lesson={lesson}
                      isImportant
                      attachedNotesCount={(plansByLessonId.get(lesson.id) ?? []).length}
                      onPress={setActiveLesson}
                    />
                  ))}
                </View>
              )
            ) : calendarDayPlans.length === 0 ? (
              <EmptyState
                icon="calendar-check-outline"
                title="На этот день задач нет"
                subtitle="Выберите дату с точкой или добавьте новую запись кнопкой «+»."
              />
            ) : (
              <View style={styles.groupItems}>
                {calendarDayPlans.map((item, idx) =>
                  renderPlanCard(item, idx, calendarDayPlans.length, false)
                )}
              </View>
            )}
          </View>
        )}

        {viewMode === 'list' && (
          filter === 'important' ? (
            allImportantLessons.length === 0 ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Нет важных пар"
                subtitle="Отметьте нужную пару во вкладке «Расписание» как важную."
              />
            ) : (
              <View style={styles.groupItems}>
                {allImportantLessons.map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    isImportant
                    attachedNotesCount={(plansByLessonId.get(lesson.id) ?? []).length}
                    onPress={setActiveLesson}
                  />
                ))}
              </View>
            )
          ) : filteredPlans.length === 0 ? (
            <EmptyState
              icon="format-list-checks"
              title="Список пуст"
              subtitle="Нажмите «+», чтобы создать первую задачу."
            />
          ) : (
            <View style={styles.groupItems}>
              {filteredPlans.map((item, idx) =>
                renderPlanCard(item, idx, filteredPlans.length, filter === 'all')
              )}
            </View>
          )
        )}
      </ScrollView>

      <FAB
        icon="plus"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setFormVisible(true);
        }}
        style={[
          styles.fab,
          { backgroundColor: theme.colors.primary },
        ]}
        color={theme.colors.onPrimary}
      />

      <PlanFormSheet
        visible={formVisible}
        subjects={distinctSubjects}
        initialValues={
          viewMode === 'calendar'
            ? { dueDateISO: selectedCalendarDate }
            : undefined
        }
        onDismiss={() => setFormVisible(false)}
        onSave={(values) => {
          void addPlan(values);
          setFormVisible(false);
        }}
      />

      <LessonDetailSheet
        lesson={activeLesson}
        visible={Boolean(activeLesson)}
        isImportant={activeLesson ? importantSet.has(activeLesson.id) : false}
        attachedPlans={
          activeLesson ? plansByLessonId.get(activeLesson.id) ?? [] : []
        }
        onDismiss={() => setActiveLesson(null)}
        onToggleImportant={() => {
          if (activeLesson) void toggleImportantLesson(activeLesson.id);
        }}
        onAddNoteForLesson={() => {
          setActiveLesson(null);
          setFormVisible(true);
        }}
        onTogglePlanCompleted={(id) => void togglePlanCompleted(id)}
        onDeletePlan={(id) => void deletePlan(id)}
      />
    </View>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  subtitle: string;
}) {
  const theme = useAppContext().theme;
  return (
    <Surface
      elevation={0}
      style={[
        styles.emptyCard,
        {
          backgroundColor: theme.colors.surfaceContainer,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={36}
        color={theme.colors.onSurfaceVariant}
      />
      <Text variant="titleMedium" style={styles.emptyTitle}>
        {title}
      </Text>
      <Text
        variant="bodySmall"
        style={[styles.emptySub, { color: theme.colors.onSurfaceVariant }]}
      >
        {subtitle}
      </Text>
    </Surface>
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
  filtersScroll: {
    flexGrow: 0,
    marginBottom: SPACING.xs,
  },
  filtersContent: {
    paddingHorizontal: SPACING.sm,
    gap: SPACING.xs,
  },
  segmentedWrap: {
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
    paddingBottom: 96,
  },
  dateGroup: {
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  pillCenter: {
    alignItems: 'center',
    marginVertical: 4,
  },
  datePill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  pillText: {
    fontWeight: '600',
  },
  groupItems: {
    gap: SPACING.xs,
  },
  planCard: {
    borderRadius: RADIUS.card,
    elevation: 0,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.xs,
    gap: 4,
  },
  planInfo: {
    flex: 1,
    gap: 4,
  },
  planTitle: {
    fontWeight: '600',
  },
  completedText: {
    textDecorationLine: 'line-through',
  },
  planBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.badge,
  },
  subjectBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.badge,
    maxWidth: '75%',
  },
  planActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reorderGroup: {
    flexDirection: 'column',
  },
  compactIconBtn: {
    margin: 0,
  },
  calendarSection: {
    gap: SPACING.sm,
  },
  calendarDayTitle: {
    fontWeight: '700',
    marginTop: 4,
  },
  emptyCard: {
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontWeight: '600',
  },
  emptySub: {
    textAlign: 'center',
    lineHeight: 18,
  },
  fab: {
    position: 'absolute',
    right: SPACING.sm,
    bottom: SPACING.sm,
    borderRadius: RADIUS.card,
  },
});
