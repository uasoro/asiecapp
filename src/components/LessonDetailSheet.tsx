import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Checkbox,
  Divider,
  IconButton,
  Surface,
  Text,
} from 'react-native-paper';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import type { Lesson, PlanItem } from '../types';
import { formatDayTitle } from '../utils/dates';
import { BottomSheetModal } from './BottomSheetModal';
import { MD3Switch } from './MD3Switch';

interface LessonDetailSheetProps {
  lesson: Lesson | null;
  visible: boolean;
  isImportant: boolean;
  attachedPlans: PlanItem[];
  onDismiss: () => void;
  onToggleImportant: () => void;
  onAddNoteForLesson: () => void;
  onTogglePlanCompleted: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
}

const CATEGORY_LABELS: Record<PlanItem['category'], string> = {
  debt: 'Долг',
  homework: 'Д/З',
  plan: 'План',
};

export function LessonDetailSheet({
  lesson,
  visible,
  isImportant,
  attachedPlans,
  onDismiss,
  onToggleImportant,
  onAddNoteForLesson,
  onTogglePlanCompleted,
  onDeletePlan,
}: LessonDetailSheetProps) {
  const theme = useAppTheme();

  const location = lesson
    ? [lesson.room ? `каб. ${lesson.room}` : '', lesson.building]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <BottomSheetModal visible={visible} onDismiss={onDismiss} maxHeightPercent={86}>
      {lesson ? (
        <View style={styles.container}>
          <View style={styles.headerBlock}>
            <Text
              variant="labelMedium"
              style={{ color: theme.colors.primary, fontWeight: '600' }}
            >
              {formatDayTitle(lesson.dateISO)} · {lesson.paraNumber} пара ({lesson.timeRange})
            </Text>
            <Text variant="headlineSmall" style={styles.title}>
              {lesson.subject}
            </Text>
            <View style={styles.metaList}>
              {lesson.subgroup ? (
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="account-group-outline"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text
                    variant="bodyMedium"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {lesson.subgroup}
                  </Text>
                </View>
              ) : null}
              {lesson.teacher ? (
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="account-tie-outline"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text
                    variant="bodyMedium"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {lesson.teacher}
                  </Text>
                </View>
              ) : null}
              {location ? (
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="map-marker-outline"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text
                    variant="bodyMedium"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {location}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <Surface
            elevation={0}
            style={[
              styles.importantSwitchBox,
              {
                backgroundColor: isImportant
                  ? theme.colors.errorContainer
                  : theme.colors.surfaceContainerHigh,
              },
            ]}
          >
            <View style={styles.switchTextCol}>
              <Text
                variant="titleSmall"
                style={{
                  color: isImportant
                    ? theme.colors.onErrorContainer
                    : theme.colors.onSurface,
                  fontWeight: '600',
                }}
              >
                Важная пара (зачёт / контрольная)
              </Text>
              <Text
                variant="bodySmall"
                style={{
                  color: isImportant
                    ? theme.colors.onErrorContainer
                    : theme.colors.onSurfaceVariant,
                }}
              >
                Выделит карточку и отметит день в календаре недели
              </Text>
            </View>
            <MD3Switch
              value={isImportant}
              onValueChange={onToggleImportant}
              accessibilityLabel="Важная пара"
            />
          </Surface>

          <Divider style={styles.divider} />

          <View style={styles.notesHeader}>
            <Text variant="titleMedium" style={{ fontWeight: '600' }}>
              Заметки и долги по паре
            </Text>
            <Text
              variant="labelMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {attachedPlans.length}
            </Text>
          </View>

          {attachedPlans.length === 0 ? (
            <Surface
              elevation={0}
              style={[
                styles.emptyNotes,
                { backgroundColor: theme.colors.surfaceContainer },
              ]}
            >
              <Text
                variant="bodyMedium"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                К этой паре пока не привязано заметок или долгов.
              </Text>
            </Surface>
          ) : (
            <View style={styles.notesList}>
              {attachedPlans.map((plan) => (
                <Surface
                  key={plan.id}
                  elevation={0}
                  style={[
                    styles.noteItem,
                    { backgroundColor: theme.colors.surfaceContainerHigh },
                  ]}
                >
                  <Checkbox
                    status={plan.completed ? 'checked' : 'unchecked'}
                    onPress={() => onTogglePlanCompleted(plan.id)}
                  />
                  <View style={styles.noteTextWrap}>
                    <Text
                      variant="bodyMedium"
                      style={[
                        styles.noteTitle,
                        plan.completed && styles.completedText,
                      ]}
                    >
                      {plan.title}
                    </Text>
                    <Text
                      variant="labelSmall"
                      style={{ color: theme.colors.primary }}
                    >
                      {CATEGORY_LABELS[plan.category]}
                      {plan.description ? ` · ${plan.description}` : ''}
                    </Text>
                  </View>
                  <IconButton
                    icon="delete-outline"
                    size={18}
                    onPress={() => onDeletePlan(plan.id)}
                  />
                </Surface>
              ))}
            </View>
          )}

          <Button
            mode="contained"
            icon="plus"
            onPress={onAddNoteForLesson}
            style={styles.addBtn}
            contentStyle={styles.addBtnContent}
          >
            Добавить заметку / долг
          </Button>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.xs,
  },
  headerBlock: {
    gap: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  title: {
    fontWeight: '700',
  },
  metaList: {
    gap: 6,
    marginTop: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  importantSwitchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.sm,
    borderRadius: RADIUS.card,
    gap: SPACING.sm,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  divider: {
    marginVertical: SPACING.xs,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyNotes: {
    padding: SPACING.sm,
    borderRadius: RADIUS.card,
  },
  notesList: {
    gap: SPACING.xs,
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.card,
    paddingVertical: 4,
    paddingRight: 4,
  },
  noteTextWrap: {
    flex: 1,
    gap: 2,
  },
  noteTitle: {
    fontWeight: '500',
  },
  completedText: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  addBtn: {
    borderRadius: RADIUS.card,
    marginTop: SPACING.xs,
  },
  addBtnContent: {
    height: 48,
  },
});
