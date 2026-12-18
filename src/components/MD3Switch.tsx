import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '../theme/presets';

interface MD3SwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const THUMB_OFF = 16;
const THUMB_ON = 24;

export function MD3Switch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: MD3SwitchProps) {
  const theme = useAppTheme();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(value ? 1 : 0, { duration: 180 }));
  }, [value, progress]);

  const trackAnimatedStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.surfaceContainerHighest, theme.colors.primary]
    );
    const borderColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.outline, theme.colors.primary]
    );
    return {
      backgroundColor,
      borderColor,
    };
  });

  const thumbAnimatedStyle = useAnimatedStyle(() => {
    const size = interpolate(progress.value, [0, 1], [THUMB_OFF, THUMB_ON]);
    // Center positions inside 52x32 track (border 2px each side -> inner 48px)
    // Off center: 14px from left; On center: 34px from left
    const centerOffset = interpolate(progress.value, [0, 1], [14, 34]);
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.outline, theme.colors.onPrimary]
    );

    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      transform: [{ translateX: centerOffset - size / 2 }],
      backgroundColor,
    };
  });

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 1], [0, 1]),
    transform: [{ scale: interpolate(progress.value, [0.5, 1], [0.6, 1]) }],
  }));

  return (
    <Pressable
      role="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <Animated.View style={[styles.track, trackAnimatedStyle]}>
        <Animated.View style={[styles.thumb, thumbAnimatedStyle]}>
          <Animated.View style={checkAnimatedStyle}>
            <MaterialCommunityIcons
              name="check"
              size={14}
              color={theme.colors.primary}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    borderWidth: 2,
    justifyContent: 'center',
  },
  thumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
