import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Surface, Text } from 'react-native-paper';
import { APP_ICONS } from '../constants/appIcons';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';
import type { AppIconId } from '../types';

interface AppIconPickerDialogProps {
  visible: boolean;
  selectedIcon: AppIconId;
  onDismiss: () => void;
  onSelectIcon: (iconId: AppIconId) => void;
}

export function AppIconPickerDialog({
  visible,
  selectedIcon,
  onDismiss,
  onSelectIcon,
}: AppIconPickerDialogProps) {
  const theme = useAppTheme();

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={[
          styles.dialog,
          { backgroundColor: theme.colors.surfaceContainerHigh },
        ]}
      >
        <Dialog.Title style={styles.title}>Иконка приложения</Dialog.Title>
        <Dialog.Content>
          <View style={styles.grid}>
            {APP_ICONS.map((icon) => {
              const selected = icon.id === selectedIcon;
              return (
                <Pressable
                  key={icon.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSelectIcon(icon.id);
                  }}
                  style={styles.gridItem}
                  accessibilityRole="button"
                  accessibilityLabel={icon.label}
                  accessibilityState={{ selected }}
                >
                  <Surface
                    elevation={0}
                    style={[
                      styles.iconTile,
                      {
                        backgroundColor: selected
                          ? theme.colors.primaryContainer
                          : theme.colors.surfaceContainer,
                        borderColor: selected
                          ? theme.colors.primary
                          : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.imageWrap}>
                      <Image source={icon.source} style={styles.iconImage} />
                      {selected && (
                        <View
                          style={[
                            styles.checkBadge,
                            { backgroundColor: theme.colors.primary },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="check"
                            size={12}
                            color={theme.colors.onPrimary}
                          />
                        </View>
                      )}
                    </View>
                    <Text
                      variant="labelSmall"
                      numberOfLines={1}
                      style={[
                        styles.iconLabel,
                        {
                          color: selected
                            ? theme.colors.onPrimaryContainer
                            : theme.colors.onSurfaceVariant,
                          fontWeight: selected ? '700' : '500',
                        },
                      ]}
                    >
                      {icon.label}
                    </Text>
                  </Surface>
                </Pressable>
              );
            })}
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Закрыть</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    borderRadius: RADIUS.sheetTop,
  },
  title: {
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  gridItem: {
    width: '25%',
    padding: 4,
  },
  iconTile: {
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    paddingHorizontal: 4,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    gap: 6,
  },
  imageWrap: {
    position: 'relative',
  },
  iconImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  checkBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
});
