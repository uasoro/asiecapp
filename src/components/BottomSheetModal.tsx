import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { RADIUS, SPACING, useAppTheme } from '../theme/presets';

interface BottomSheetModalProps {
  visible: boolean;
  onDismiss: () => void;
  children: React.ReactNode;
  maxHeightPercent?: number;
  contentStyle?: ViewStyle;
  /**
   * Moves the sheet smoothly upward immediately when a text input is focused
   * (in sync with the keyboard slide-up instead of waiting for late keyboardDidShow).
   */
  keyboardActive?: boolean;
  /**
   * Desired vertical lift in dp when `keyboardActive` is true (clamped safely below the status bar).
   */
  keyboardLift?: number;
}

export function BottomSheetModal({
  visible,
  onDismiss,
  children,
  maxHeightPercent = 88,
  contentStyle,
  keyboardActive = false,
  keyboardLift = 96,
}: BottomSheetModalProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const [rendered, setRendered] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setRendered(true);
    }
  }

  const isClosingRef = useRef(false);
  const translateY = useSharedValue(windowHeight);
  const keyboardShiftY = useSharedValue(0);
  const backdropProgress = useSharedValue(0);
  const sheetHeight = useSharedValue(Math.round(windowHeight * 0.55));

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      if (h > 0) {
        sheetHeight.set(h);
      }
    },
    [sheetHeight]
  );

  // Immediately glide up/down in parallel with the OS keyboard animation (no late jump)
  useEffect(() => {
    if (!rendered || isClosingRef.current) return;

    if (keyboardActive) {
      const measuredSheetH = sheetHeight.get();
      const sheetTopY = windowHeight - measuredSheetH;
      const maxLiftToTop = Math.max(0, sheetTopY - insets.top - 16);
      const lift = Math.min(Math.max(0, keyboardLift), maxLiftToTop);
      keyboardShiftY.set(
        withTiming(-lift, {
          duration: 240,
          easing: Easing.out(Easing.cubic),
        })
      );
    } else {
      keyboardShiftY.set(
        withTiming(0, {
          duration: 210,
          easing: Easing.out(Easing.cubic),
        })
      );
    }
  }, [rendered, keyboardActive, keyboardLift, windowHeight, insets.top, sheetHeight, keyboardShiftY]);

  // Also gently lower if the user dismisses the keyboard via Android system Back/chevron
  useEffect(() => {
    if (!rendered) return;
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardShiftY.set(
        withTiming(0, {
          duration: 200,
          easing: Easing.out(Easing.cubic),
        })
      );
    });
    return () => hideSub.remove();
  }, [rendered, keyboardShiftY]);

  const animateIn = useCallback(() => {
    isClosingRef.current = false;
    keyboardShiftY.set(0);
    backdropProgress.set(
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })
    );
    translateY.set(
      withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
  }, [backdropProgress, keyboardShiftY, translateY]);

  const finishClose = useCallback(
    (notifyDismiss: boolean) => {
      isClosingRef.current = false;
      keyboardShiftY.set(0);
      setRendered(false);
      translateY.set(windowHeight);
      backdropProgress.set(0);
      if (notifyDismiss) {
        onDismiss();
      }
    },
    [backdropProgress, keyboardShiftY, onDismiss, translateY, windowHeight]
  );

  const animateOut = useCallback(
    (notifyDismiss: boolean) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      Keyboard.dismiss();
      const targetY = Math.max(sheetHeight.get(), 320) + 48;

      backdropProgress.set(
        withTiming(0, { duration: 180, easing: Easing.in(Easing.cubic) })
      );
      translateY.set(
        withTiming(
          targetY,
          { duration: 200, easing: Easing.in(Easing.cubic) },
          (finished) => {
            if (finished) {
              scheduleOnRN(finishClose, notifyDismiss);
            }
          }
        )
      );
    },
    [backdropProgress, finishClose, sheetHeight, translateY]
  );

  useEffect(() => {
    if (visible && rendered) {
      animateIn();
    } else if (!visible && rendered) {
      animateOut(false);
    }
  }, [visible, rendered, animateIn, animateOut]);

  const requestClose = useCallback(() => {
    animateOut(true);
  }, [animateOut]);

  const handlePanGesture = usePanGesture({
    activeOffsetY: 6,
    onUpdate: (e) => {
      'worklet';
      const nextY = Math.max(0, e.translationY);
      translateY.set(nextY);
      const h = Math.max(sheetHeight.get(), 240);
      backdropProgress.set(interpolate(nextY, [0, h], [1, 0]));
    },
    onDeactivate: (e) => {
      'worklet';
      const h = Math.max(sheetHeight.get(), 240);
      const shouldClose =
        e.translationY > Math.min(110, h * 0.28) || e.velocityY > 550;

      if (shouldClose) {
        scheduleOnRN(requestClose);
      } else {
        translateY.set(
          withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) })
        );
        backdropProgress.set(
          withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) })
        );
      }
    },
  });

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropProgress.value * 0.55,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value + keyboardShiftY.value }],
  }));

  const maxSheetHeight = Math.round(windowHeight * (maxHeightPercent / 100));

  return (
    <Modal
      visible={rendered}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={requestClose}
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={requestClose}
          accessibilityLabel="Закрыть окно"
        >
          <Animated.View style={[styles.backdrop, backdropAnimatedStyle]} />
        </Pressable>

        <Animated.View
          onLayout={handleLayout}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surfaceContainerLow,
              maxHeight: maxSheetHeight,
            },
            sheetAnimatedStyle,
          ]}
        >
          <GestureDetector gesture={handlePanGesture}>
            <View style={styles.handleZone}>
              <View
                style={[
                  styles.handle,
                  { backgroundColor: theme.colors.outline },
                ]}
              />
            </View>
          </GestureDetector>

          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingBottom: Math.max(insets.bottom, SPACING.md) + SPACING.xs,
              },
              contentStyle,
            ]}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: '#000000',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: RADIUS.sheetTop,
    borderTopRightRadius: RADIUS.sheetTop,
    overflow: 'hidden',
  },
  handleZone: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    opacity: 0.55,
  },
  scrollContent: {
    paddingHorizontal: SPACING.sm,
    paddingTop: 4,
  },
});
