import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Surface, Text } from 'react-native-paper';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import type { TimeOfDay } from '../types';

interface TimePickerDialogProps {
  visible: boolean;
  title: string;
  initialTime: TimeOfDay;
  onDismiss: () => void;
  onConfirm: (time: TimeOfDay) => void;
}

function TimePickerContent({
  title,
  initialTime,
  onDismiss,
  onConfirm,
}: Omit<TimePickerDialogProps, 'visible'>) {
  const theme = useAppTheme();
  const [hour, setHour] = useState(initialTime.hour);
  const [minute, setMinute] = useState(initialTime.minute);

  const stepHour = (delta: number) => {
    setHour((prev) => (prev + delta + 24) % 24);
  };

  const stepMinute = (delta: number) => {
    setMinute((prev) => (prev + delta + 60) % 60);
  };

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  return (
    <>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Content>
        <View style={styles.row}>
          <Surface
            elevation={0}
            style={[styles.column, { backgroundColor: theme.colors.surfaceContainer }]}
          >
            <IconButton icon="chevron-up" onPress={() => stepHour(1)} />
            <Text variant="displaySmall" style={styles.valueText}>
              {pad(hour)}
            </Text>
            <IconButton icon="chevron-down" onPress={() => stepHour(-1)} />
            <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Часы
            </Text>
          </Surface>

          <Text variant="displaySmall" style={styles.colon}>
            :
          </Text>

          <Surface
            elevation={0}
            style={[styles.column, { backgroundColor: theme.colors.surfaceContainer }]}
          >
            <IconButton icon="chevron-up" onPress={() => stepMinute(5)} />
            <Text variant="displaySmall" style={styles.valueText}>
              {pad(minute)}
            </Text>
            <IconButton icon="chevron-down" onPress={() => stepMinute(-5)} />
            <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Минуты
            </Text>
          </Surface>
        </View>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onDismiss}>Отмена</Button>
        <Button mode="contained" onPress={() => onConfirm({ hour, minute })}>
          Сохранить
        </Button>
      </Dialog.Actions>
    </>
  );
}

export function TimePickerDialog({
  visible,
  title,
  initialTime,
  onDismiss,
  onConfirm,
}: TimePickerDialogProps) {
  const theme = useAppTheme();

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={{
          backgroundColor: theme.colors.surfaceContainerHigh,
          borderRadius: RADIUS.card + 8,
        }}
      >
        {visible ? (
          <TimePickerContent
            title={title}
            initialTime={initialTime}
            onDismiss={onDismiss}
            onConfirm={onConfirm}
          />
        ) : null}
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  column: {
    alignItems: 'center',
    borderRadius: RADIUS.card,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    minWidth: 96,
  },
  valueText: {
    fontWeight: '700',
  },
  colon: {
    fontWeight: '700',
    marginHorizontal: 4,
  },
});
