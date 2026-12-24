import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { release, useLayer, useNavigation } from './navigation';
import { useColors } from './theme';
import { useReducedMotion } from './useReducedMotion';

/** Comes up from the bottom over part of what's there. Back, a tap outside or a drag down sends it away. */
export function Sheet({ header, children }: { header: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { back } = useNavigation();
  const { there, pull, enter } = useLayer();
  const { height: screen } = useWindowDimensions();
  const still = useReducedMotion();
  const [height, setHeight] = useState(0);
  const scrolled = useRef(0);

  const [pan, listPan] = useMemo(() => {
    const down = (allowed: () => boolean) =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 6 && dy > Math.abs(dx) && allowed(),
        onPanResponderMove: (_, { dy }) => pull.setValue(Math.min(1, Math.max(0, dy) / height)),
        onPanResponderRelease: (_, { dy, vy }) => (vy > 0.5 || (dy > height / 3 && vy > -0.1) ? back() : release(pull)),
        onPanResponderTerminate: () => release(pull),
      }).panHandlers;
    // Further down the list, pulling down scrolls it.
    return [down(() => true), down(() => scrolled.current <= 0)];
  }, [back, pull, height]);

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.shade, opacity: there }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={back} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View pointerEvents="box-none" style={styles.bottom}>
        <Animated.View
          accessibilityViewIsModal
          onLayout={({ nativeEvent }) => {
            // How far it has to come is only known now.
            if (height === 0) enter();
            setHeight(nativeEvent.layout.height);
          }}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              maxHeight: screen - insets.top - 56,
              opacity: still ? there : 1,
              transform: [{ translateY: there.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : height || screen, 0] }) }],
            },
          ]}
        >
          <View {...pan} style={styles.top}>
            <View style={[styles.grip, { backgroundColor: colors.muted }]} />
            {header}
          </View>
          <View {...listPan} style={styles.list}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 12 }]}
              overScrollMode="never"
              scrollEventThrottle={16}
              onScroll={({ nativeEvent }) => {
                scrolled.current = nativeEvent.contentOffset.y;
              }}
            >
              {children}
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 560, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  top: { paddingTop: 10, paddingHorizontal: 20, paddingBottom: 12, gap: 14 },
  grip: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, opacity: 0.5 },
  list: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 8 },
});
