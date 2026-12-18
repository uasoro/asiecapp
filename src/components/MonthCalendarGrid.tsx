import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Surface, Text } from 'react-native-paper';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import { formatMonthYear, getMonthCalendarGrid, getTodayISO, parseISODate } from '../utils/dates';

const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

interface MonthCalendarGridProps {
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string) => void;
  markedDates?: Set<string>;
  importantDates?: Set<string>;
}

export function MonthCalendarGrid({
  selectedDateISO,
  onSelectDate,
  markedDates,
  importantDates,
}: MonthCalendarGridProps) {
  const theme = useAppTheme();
  const todayISO = getTodayISO();
  const initialDate = parseISODate(selectedDateISO || todayISO);
  const [cursor, setCursor] = useState({
    year: initialDate.getFullYear(),
    month: initialDate.getMonth(),
  });

  const cells = useMemo(
    () => getMonthCalendarGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const goMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  return (
    <Surface
      elevation={0}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceContainer,
        },
      ]}
    >
      <View style={styles.header}>
        <IconButton
          icon="chevron-left"
          size={20}
          onPress={() => goMonth(-1)}
          accessibilityLabel="Предыдущий месяц"
        />
        <Text variant="titleMedium" style={styles.monthTitle}>
          {formatMonthYear(cursor.year, cursor.month)}
        </Text>
        <IconButton
          icon="chevron-right"
          size={20}
          onPress={() => goMonth(1)}
          accessibilityLabel="Следующий месяц"
        />
      </View>

      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((label) => (
          <View key={label} style={styles.weekdayCell}>
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.onSurfaceVariant, fontWeight: '600' }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => {
          const isSelected = selectedDateISO === cell.dateISO;
          const isToday = todayISO === cell.dateISO;
          const hasMark = markedDates?.has(cell.dateISO) ?? false;
          const hasImportant = importantDates?.has(cell.dateISO) ?? false;

          return (
            <Pressable
              key={cell.dateISO}
              onPress={() => onSelectDate(cell.dateISO)}
              style={styles.dayCellWrapper}
              android_ripple={{ color: theme.colors.primaryContainer, borderless: true }}
            >
              <View
                style={[
                  styles.dayPill,
                  isSelected && { backgroundColor: theme.colors.primary },
                  !isSelected &&
                    isToday && {
                      backgroundColor: theme.colors.primaryContainer,
                      borderWidth: 1,
                      borderColor: theme.colors.primary,
                    },
                ]}
              >
                <Text
                  variant="bodySmall"
                  style={[
                    styles.dayText,
                    {
                      color: isSelected
                        ? theme.colors.onPrimary
                        : !cell.inMonth
                          ? theme.colors.outline
                          : isToday
                            ? theme.colors.onPrimaryContainer
                            : theme.colors.onSurface,
                      fontWeight: isSelected || isToday ? '700' : '500',
                    },
                  ]}
                >
                  {cell.day}
                </Text>
              </View>
              <View style={styles.dotsRow}>
                {hasMark && (
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.onPrimary
                          : theme.colors.primary,
                      },
                    ]}
                  />
                )}
                {hasImportant && (
                  <View style={[styles.dot, { backgroundColor: theme.colors.error }]} />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADIUS.card,
    padding: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  monthTitle: {
    fontWeight: '600',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekdayCell: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellWrapper: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: 2,
  },
  dayPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 6,
    alignItems: 'center',
    marginTop: 2,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
});
