import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Surface, Text } from 'react-native-paper';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import type { Lesson } from '../types';

interface LessonCardProps {
  lesson: Lesson;
  isImportant: boolean;
  attachedNotesCount: number;
  onPress: (lesson: Lesson) => void;
}

export const LessonCard = React.memo(function LessonCard({
  lesson,
  isImportant,
  attachedNotesCount,
  onPress,
}: LessonCardProps) {
  const theme = useAppTheme();

  const cardBg = isImportant
    ? theme.colors.errorContainer
    : theme.colors.surfaceContainerHigh;
  const primaryText = isImportant
    ? theme.colors.onErrorContainer
    : theme.colors.onSurface;
  const secondaryText = isImportant
    ? theme.colors.onErrorContainer
    : theme.colors.onSurfaceVariant;
  const badgeBg = isImportant
    ? theme.colors.error
    : theme.colors.primaryContainer;
  const badgeText = isImportant
    ? theme.colors.onError
    : theme.colors.onPrimaryContainer;

  const locationLabel = [
    lesson.room ? `каб. ${lesson.room}` : '',
    lesson.building,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      mode="contained"
      onPress={() => onPress(lesson)}
      style={[styles.card, { backgroundColor: cardBg }]}
    >
      <Card.Content style={styles.content}>
        <View style={styles.timeColumn}>
          <Text
            variant="titleLarge"
            style={[styles.startTime, { color: primaryText }]}
          >
            {lesson.startTime || '—'}
          </Text>
          <Text
            variant="bodySmall"
            style={[styles.endTime, { color: secondaryText }]}
          >
            {lesson.endTime || ''}
          </Text>
          <Surface
            elevation={0}
            style={[
              styles.paraBadge,
              {
                backgroundColor: isImportant
                  ? 'rgba(0,0,0,0.14)'
                  : theme.colors.surfaceContainerHighest,
              },
            ]}
          >
            <Text
              variant="labelSmall"
              style={{ color: primaryText, fontWeight: '700' }}
            >
              {lesson.paraNumber > 0 ? `${lesson.paraNumber} пара` : 'Пара'}
            </Text>
          </Surface>
        </View>

        <View
          style={[
            styles.verticalDivider,
            { backgroundColor: theme.colors.outlineVariant, opacity: 0.45 },
          ]}
        />

        <View style={styles.detailsColumn}>
          <View style={styles.topRow}>
            <Text
              variant="titleMedium"
              numberOfLines={3}
              style={[styles.subjectText, { color: primaryText }]}
            >
              {lesson.subject}
            </Text>
            <View style={styles.indicatorsRow}>
              {isImportant && (
                <MaterialCommunityIcons
                  name="alert-circle"
                  size={18}
                  color={theme.colors.error}
                />
              )}
              {attachedNotesCount > 0 && (
                <Surface
                  elevation={0}
                  style={[
                    styles.notesIndicator,
                    {
                      backgroundColor: isImportant
                        ? theme.colors.error
                        : theme.colors.secondaryContainer,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="note-text-outline"
                    size={12}
                    color={
                      isImportant
                        ? theme.colors.onError
                        : theme.colors.onSecondaryContainer
                    }
                  />
                  <Text
                    variant="labelSmall"
                    style={{
                      color: isImportant
                        ? theme.colors.onError
                        : theme.colors.onSecondaryContainer,
                      fontWeight: '700',
                      fontSize: 11,
                    }}
                  >
                    {attachedNotesCount}
                  </Text>
                </Surface>
              )}
            </View>
          </View>

          {lesson.subgroup ? (
            <Text
              variant="labelSmall"
              style={[styles.subgroupText, { color: secondaryText }]}
            >
              {lesson.subgroup}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            {lesson.teacher ? (
              <Text
                variant="bodySmall"
                numberOfLines={1}
                style={[styles.teacherText, { color: secondaryText }]}
              >
                {lesson.teacher}
              </Text>
            ) : (
              <View />
            )}

            {locationLabel ? (
              <Surface
                elevation={0}
                style={[styles.roomBadge, { backgroundColor: badgeBg }]}
              >
                <Text
                  variant="labelSmall"
                  style={{ color: badgeText, fontWeight: '700' }}
                >
                  {locationLabel}
                </Text>
              </Surface>
            ) : null}
          </View>
        </View>
      </Card.Content>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    elevation: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    gap: SPACING.sm,
  },
  timeColumn: {
    width: 68,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  startTime: {
    fontWeight: '700',
    fontSize: 20,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  endTime: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
    opacity: 0.8,
    fontVariant: ['tabular-nums'],
  },
  paraBadge: {
    marginTop: SPACING.xs,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 3,
    borderRadius: RADIUS.badge,
  },
  verticalDivider: {
    width: 1,
    marginVertical: 2,
  },
  detailsColumn: {
    flex: 1,
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  subjectText: {
    flex: 1,
    fontWeight: '600',
    lineHeight: 22,
  },
  indicatorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  notesIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.badge,
  },
  subgroupText: {
    fontWeight: '500',
    opacity: 0.85,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    marginTop: 2,
  },
  teacherText: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    opacity: 0.85,
  },
  roomBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.badge,
  },
});
