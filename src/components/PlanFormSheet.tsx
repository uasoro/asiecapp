import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, SegmentedButtons, Surface, Text, TextInput } from 'react-native-paper';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import type { PlanCategory } from '../types';
import { addDaysISO, formatPillDate, getTodayISO } from '../utils/dates';
import { BottomSheetModal } from './BottomSheetModal';
import { MonthCalendarGrid } from './MonthCalendarGrid';

export interface PlanFormInitialValues {
  title?: string;
  description?: string;
  category?: PlanCategory;
  dueDateISO?: string;
  subjectName?: string;
  lessonId?: string;
}

interface PlanFormValues {
  title: string;
  description?: string;
  category: PlanCategory;
  dueDateISO?: string;
  subjectName?: string;
  lessonId?: string;
}

interface PlanFormSheetProps {
  visible: boolean;
  initialValues?: PlanFormInitialValues;
  subjects: string[];
  onDismiss: () => void;
  onSave: (values: PlanFormValues) => void;
}

function PlanFormBody({
  initialValues,
  subjects,
  onInputFocusChange,
  onDismiss,
  onSave,
}: Omit<PlanFormSheetProps, 'visible'> & {
  onInputFocusChange: (focused: boolean) => void;
}) {
  const theme = useAppTheme();
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [description, setDescription] = useState(initialValues?.description ?? '');
  const [category, setCategory] = useState<PlanCategory>(initialValues?.category ?? 'plan');
  const [dueDateISO, setDueDateISO] = useState<string | undefined>(initialValues?.dueDateISO);
  const [subjectName, setSubjectName] = useState<string | undefined>(initialValues?.subjectName);
  const [lessonId, setLessonId] = useState<string | undefined>(initialValues?.lessonId);
  const [showCalendar, setShowCalendar] = useState(false);
  const [titleError, setTitleError] = useState(false);

  const todayISO = getTodayISO();
  const tomorrowISO = addDaysISO(todayISO, 1);

  const handleSave = () => {
    if (!title.trim()) {
      setTitleError(true);
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      dueDateISO,
      subjectName,
      lessonId,
    });
  };

  return (
    <>
      <Text variant="titleLarge" style={styles.sheetTitle}>
        Новая запись
      </Text>

      <View style={styles.formSection}>
        <TextInput
          mode="outlined"
          label="Название *"
          placeholder="Например: Сдать лабораторную №3"
          value={title}
          onFocus={() => onInputFocusChange(true)}
          onBlur={() => onInputFocusChange(false)}
          onChangeText={(text) => {
            setTitle(text);
            if (titleError && text.trim()) setTitleError(false);
          }}
          error={titleError}
          style={styles.input}
        />
        {titleError && (
          <Text variant="labelSmall" style={{ color: theme.colors.error }}>
            Введите название задачи или долга
          </Text>
        )}

        <TextInput
          mode="outlined"
          label="Описание (опционально)"
          placeholder="Подробности, ссылка, вопросы к зачёту..."
          value={description}
          onFocus={() => onInputFocusChange(true)}
          onBlur={() => onInputFocusChange(false)}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          style={styles.input}
        />
      </View>

      <Text variant="labelLarge" style={styles.sectionLabel}>
        Категория
      </Text>
      <SegmentedButtons
        value={category}
        onValueChange={(val) => setCategory(val as PlanCategory)}
        buttons={[
          { value: 'debt', label: 'Долг' },
          { value: 'homework', label: 'Д/З' },
          { value: 'plan', label: 'План' },
        ]}
        style={styles.segmented}
      />

      <Text variant="labelLarge" style={styles.sectionLabel}>
        Дата сдачи (опционально)
      </Text>
      <View style={styles.chipRow}>
        <Chip
          selected={dueDateISO === todayISO}
          onPress={() => setDueDateISO(dueDateISO === todayISO ? undefined : todayISO)}
          showSelectedCheck
        >
          Сегодня
        </Chip>
        <Chip
          selected={dueDateISO === tomorrowISO}
          onPress={() => setDueDateISO(dueDateISO === tomorrowISO ? undefined : tomorrowISO)}
          showSelectedCheck
        >
          Завтра
        </Chip>
        <Chip
          icon="calendar"
          selected={showCalendar}
          onPress={() => setShowCalendar((prev) => !prev)}
        >
          {dueDateISO ? formatPillDate(dueDateISO) : 'Выбрать дату'}
        </Chip>
        {dueDateISO && (
          <Chip icon="close" onPress={() => setDueDateISO(undefined)}>
            Сбросить
          </Chip>
        )}
      </View>

      {showCalendar && (
        <View style={styles.calendarWrap}>
          <MonthCalendarGrid
            selectedDateISO={dueDateISO ?? null}
            onSelectDate={(picked) => {
              setDueDateISO(picked);
              setShowCalendar(false);
            }}
          />
        </View>
      )}

      <Text variant="labelLarge" style={styles.sectionLabel}>
        Предмет из расписания (опционально)
      </Text>
      {lessonId && subjectName ? (
        <Surface
          elevation={0}
          style={[
            styles.linkedLessonBox,
            { backgroundColor: theme.colors.secondaryContainer },
          ]}
        >
          <Text
            variant="bodySmall"
            style={{ color: theme.colors.onSecondaryContainer, fontWeight: '600' }}
          >
            Привязано к паре: {subjectName}
          </Text>
        </Surface>
      ) : null}

      {subjects.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subjectsScroll}
        >
          {subjects.map((subj) => {
            const selected = subjectName === subj;
            return (
              <Chip
                key={subj}
                selected={selected}
                onPress={() => {
                  setSubjectName(selected ? undefined : subj);
                  if (selected) setLessonId(undefined);
                }}
                showSelectedCheck
              >
                {subj}
              </Chip>
            );
          })}
        </ScrollView>
      ) : (
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          Список предметов появится после первой загрузки расписания.
        </Text>
      )}

      <View style={styles.actionsRow}>
        <Button mode="text" onPress={onDismiss} style={styles.actionBtn}>
          Отмена
        </Button>
        <Button mode="contained" onPress={handleSave} style={styles.actionBtn}>
          Сохранить
        </Button>
      </View>
    </>
  );
}

export function PlanFormSheet({
  visible,
  initialValues,
  subjects,
  onDismiss,
  onSave,
}: PlanFormSheetProps) {
  const [inputFocused, setInputFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleInputFocusChange = useCallback((focused: boolean) => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    if (focused) {
      setInputFocused(true);
    } else {
      // Short grace delay prevents dipping when switching between Title and Description
      blurTimerRef.current = setTimeout(() => {
        setInputFocused(false);
      }, 90);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setInputFocused(false);
    });
    return () => {
      hideSub.remove();
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };
  }, [visible]);

  return (
    <BottomSheetModal
      visible={visible}
      onDismiss={() => {
        setInputFocused(false);
        onDismiss();
      }}
      maxHeightPercent={92}
      keyboardActive={visible && inputFocused}
      keyboardLift={104}
    >
      {visible ? (
        <PlanFormBody
          initialValues={initialValues}
          subjects={subjects}
          onInputFocusChange={handleInputFocusChange}
          onDismiss={() => {
            setInputFocused(false);
            onDismiss();
          }}
          onSave={onSave}
        />
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheetTitle: {
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  formSection: {
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  input: {
    backgroundColor: 'transparent',
  },
  sectionLabel: {
    fontWeight: '600',
    marginTop: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  segmented: {
    marginBottom: SPACING.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  calendarWrap: {
    marginBottom: SPACING.sm,
  },
  linkedLessonBox: {
    padding: SPACING.xs,
    borderRadius: RADIUS.badge,
    marginBottom: SPACING.xs,
  },
  subjectsScroll: {
    gap: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  actionBtn: {
    borderRadius: RADIUS.card,
  },
});
