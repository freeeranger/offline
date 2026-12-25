import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Offline, { type App } from '../specs/NativeOffline';
import type { Colored } from './PickColor';
import { useColors, type Color } from './theme';
import { useReducedMotion } from './useReducedMotion';

export type Route =
  /** Without dates it's today. */
  | { name: 'day'; from?: string; to?: string; title?: string }
  /** Of everything, or of one app. */
  | { name: 'history'; app?: App }
  | { name: 'settings' }
  | { name: 'categories' }
  /** Without an id it's a new one, starting with app in it. */
  | { name: 'category'; id?: string; app?: string }
  | { name: 'color'; of: Colored; value?: Color; onPick: (color: Color) => void }
  | { name: 'sort'; app: App }
  | { name: 'goals' }
  /** Of a category, or all. */
  | { name: 'goal'; id: string };

/** These come up from the bottom, over part of what's there. */
const isSheet = ({ name }: Route) => name === 'sort' || name === 'goal';

/** Something open over Home. */
type Layer = {
  key: number;
  route: Route;
  /** 0 when it's away, 1 once it's open. */
  slide: Animated.Value;
  /** How far it's been pulled back out, 0 to 1. */
  pull: Animated.Value;
  /** Both together, which is how much of it shows: 0 when it's out of sight, 1 when it's in place. */
  there: ReturnType<typeof Animated.multiply>;
  /** Brings it in. */
  enter: () => void;
  /** Until then taps go to what's below, so the second of two quick ones doesn't land on something that wasn't there yet. */
  arrived: boolean;
  leaving: boolean;
};

const NavigationContext = createContext<{ open: (route: Route) => void; back: () => void }>({ open() {}, back() {} });
export const useNavigation = () => useContext(NavigationContext);

const LayerContext = createContext<Layer | undefined>(undefined);
/** The layer this is in. */
export const useLayer = () => useContext(LayerContext)!;

const settle = Easing.bezier(0.2, 0, 0, 1);
/**
 * How far out the back gesture pulls it. That's only a look at what's below, so it stops partway however far the finger
 * goes, and most of it comes early on. Letting go is what sends it away.
 */
const PEEK = 0.25;
const follow = Easing.bezier(0, 0, 0, 1);
const peek = (progress: number) => PEEK * follow(Math.min(1, Math.max(0, progress)));
/** Back to rest after being let go of. */
export const release = (value: Animated.Value) =>
  Animated.spring(value, { toValue: 0, stiffness: 420, damping: 41, mass: 1, useNativeDriver: true }).start();

/** Whether a page is over all of this, so nothing in it needs to move. */
const CoveredContext = createContext(false);
export const useCovered = () => useContext(CoveredContext);

/** Home, with pages and sheets coming in over it. */
export function Navigation({ home, render }: { home: ReactNode; render: (route: Route) => ReactNode }) {
  const colors = useColors();
  const [layers, setLayers] = useState<Layer[]>([]);
  const latest = useRef(layers);
  const nextKey = useRef(0);

  const change = useCallback((next: Layer[]) => {
    latest.current = next;
    setLayers(next);
  }, []);
  const top = () => latest.current.filter(layer => !layer.leaving).at(-1);

  const open = useCallback(
    (route: Route) => {
      // The second of two quick taps.
      if (top()?.route.name === route.name) return;
      const key = nextKey.current++;
      const slide = new Animated.Value(0);
      const pull = new Animated.Value(0);
      const there = Animated.multiply(slide, pull.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
      const enter = () =>
        Animated.timing(slide, { toValue: 1, duration: 320, easing: settle, useNativeDriver: true }).start(() =>
          change(latest.current.map(layer => (layer.key === key ? { ...layer, arrived: true } : layer))),
        );
      change([...latest.current, { key, route, slide, pull, there, enter, arrived: false, leaving: false }]);
    },
    [change],
  );

  const back = useCallback(() => {
    const leaver = top();
    if (!leaver) return;
    change(latest.current.map(layer => (layer === leaver ? { ...layer, leaving: true } : layer)));
    Animated.timing(leaver.slide, { toValue: 0, duration: 240, easing: settle, useNativeDriver: true }).start(() =>
      change(latest.current.filter(layer => layer.key !== leaver.key)),
    );
  }, [change]);

  useEffect(() => {
    const subscription = Offline.onBack(({ phase, progress }) => {
      const pull = top()?.pull;
      if (phase === 'Commit') back();
      else if (phase === 'Cancel') pull && release(pull);
      else pull?.setValue(peek(progress));
    });
    return () => subscription.remove();
  }, [back]);

  const depth = layers.filter(layer => !layer.leaving).length;
  useEffect(() => Offline.takeBack(depth > 0), [depth]);

  const navigation = useMemo(() => ({ open, back }), [open, back]);
  /** A screen reader only finds what's on top. */
  const reach = (under: boolean) => (under ? 'no-hide-descendants' : 'auto');
  const covered = (above: Layer[]) => above.some(({ route, arrived, leaving }) => arrived && !leaving && !isSheet(route));
  return (
    <NavigationContext.Provider value={navigation}>
      <View style={[styles.fill, { backgroundColor: colors.page }]}>
        <View style={styles.fill} importantForAccessibility={reach(depth > 0)}>
          <CoveredContext.Provider value={covered(layers)}>{home}</CoveredContext.Provider>
        </View>
        {layers.map((layer, at) => (
          <View
            key={layer.key}
            pointerEvents={layer.arrived && !layer.leaving ? 'box-none' : 'none'}
            importantForAccessibility={reach(layer.leaving || layers.slice(at + 1).some(above => !above.leaving))}
            style={StyleSheet.absoluteFill}
          >
            <LayerContext.Provider value={layer}>
              <CoveredContext.Provider value={covered(layers.slice(at + 1))}>
                {isSheet(layer.route) ? render(layer.route) : <Sliding>{render(layer.route)}</Sliding>}
              </CoveredContext.Provider>
            </LayerContext.Provider>
          </View>
        ))}
      </View>
    </NavigationContext.Provider>
  );
}

/** A whole page. It comes in from the right, and goes back out there. */
function Sliding({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { there, enter } = useLayer();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  // Only as it opens.
  useEffect(enter, []);

  // In place, it's as square as the screen.
  const corner = there.interpolate({ inputRange: [0, 0.97, 1], outputRange: [28, 28, 0] });
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.shade, opacity: there }]} />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.page,
          {
            borderTopLeftRadius: corner,
            borderBottomLeftRadius: corner,
            backgroundColor: colors.page,
            opacity: still ? there : 1,
            transform: [{ translateX: there.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : width, 0] }) }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { overflow: 'hidden' },
});
