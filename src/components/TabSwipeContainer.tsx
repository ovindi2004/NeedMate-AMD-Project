import React, { useCallback, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';

export type MainSwipeTabKey = 'home' | 'explore' | 'requests' | 'profile';

const MAIN_SWIPE_TABS: Array<{
  key: MainSwipeTabKey;
  route: '/home' | '/available-requests' | '/my-requests' | '/profile';
}> = [
  { key: 'home', route: '/home' },
  { key: 'explore', route: '/available-requests' },
  { key: 'requests', route: '/my-requests' },
  { key: 'profile', route: '/profile' },
];

interface TabSwipeContainerProps {
  activeTab: MainSwipeTabKey;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

export function TabSwipeContainer({
  activeTab,
  children,
  style,
  disabled = false,
}: TabSwipeContainerProps) {
  const { width } = useWindowDimensions();
  const translateX = useRef(new Animated.Value(0)).current;
  const navigatingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      navigatingRef.current = false;
      translateX.setValue(0);
    }, [translateX])
  );

  const currentIndex = MAIN_SWIPE_TABS.findIndex((t) => t.key === activeTab);
  const prevTab = currentIndex > 0 ? MAIN_SWIPE_TABS[currentIndex - 1] : null;
  const nextTab =
    currentIndex >= 0 && currentIndex < MAIN_SWIPE_TABS.length - 1
      ? MAIN_SWIPE_TABS[currentIndex + 1]
      : null;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          if (disabled || navigatingRef.current) return false;
          const absDx = Math.abs(gestureState.dx);
          const absDy = Math.abs(gestureState.dy);
          // Only claim clear horizontal swipes so vertical ScrollViews/FlatLists & buttons work freely.
          return absDx > 24 && absDx > absDy * 1.65;
        },
        onPanResponderMove: (_evt, gestureState) => {
          const { dx } = gestureState;
          const canSwipeLeft = Boolean(nextTab);
          const canSwipeRight = Boolean(prevTab);

          if ((dx < 0 && !canSwipeLeft) || (dx > 0 && !canSwipeRight)) {
            translateX.setValue(dx * 0.14);
            return;
          }

          translateX.setValue(dx * 0.45);
        },
        onPanResponderRelease: (_evt, gestureState) => {
          const { dx, vx } = gestureState;
          const distanceThreshold = Math.min(72, width * 0.2);
          const velocityThreshold = 0.45;

          const swipedLeft =
            Boolean(nextTab) &&
            (dx <= -distanceThreshold || (dx < -24 && vx <= -velocityThreshold));
          const swipedRight =
            Boolean(prevTab) &&
            (dx >= distanceThreshold || (dx > 24 && vx >= velocityThreshold));

          if (swipedLeft && nextTab) {
            navigatingRef.current = true;
            translateX.setValue(0);
            router.replace(nextTab.route);
            return;
          }

          if (swipedRight && prevTab) {
            navigatingRef.current = true;
            translateX.setValue(0);
            router.replace(prevTab.route);
            return;
          }

          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        },
      }),
    [disabled, nextTab, prevTab, translateX, width]
  );

  return (
    <View style={[styles.root, style]} {...panResponder.panHandlers}>
      <Animated.View
        style={[
          styles.animatedContent,
          { transform: [{ translateX }] },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  animatedContent: {
    flex: 1,
  },
});
