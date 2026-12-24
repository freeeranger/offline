import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Slice } from './breakdown';
import { Icon } from './controls';
import { fonts, inkOn, useColors } from './theme';
import { atLeast, share, short, spoken } from './time';
import { useReducedMotion } from './useReducedMotion';

const OUTER = 132;
const THICK = 48;
/** How far a picked slice comes out. */
const OUT = 7;
const SIZE = 2 * (OUTER + OUT);
const INNER = OUTER - THICK;
/** In the middle of the slices. */
const RADIUS = (OUTER + INNER) / 2;
/** Between slices, the same all the way out. Thin ones have less around them. */
const GAP = 5;
const CORNER = 10;
const ICON = 26;
/** No slice is thinner than this part of the circle, to still be seen. */
const THINNEST = 0.007;

/** A day as a circle, with the total in the middle. A tap on a slice puts that one there instead. */
export function Ring({ slices, total, when }: { slices: Slice[]; total: number; /** Such as today. */ when: string }) {
  const colors = useColors();
  const [picked, setPicked] = useState<string>();
  const one = slices.find(({ id }) => id === picked);
  const arcs = arrange(slices);

  // It turns into place, once, a little after the page it's on.
  const still = useReducedMotion();
  const here = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(here, { toValue: 1, delay: 100, duration: 480, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true }).start();
  }, [here]);

  return (
    <Pressable
      // The list below says the rest.
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${spoken(total)} of screen time ${when}`}
      onPress={({ nativeEvent }) => {
        const hit = sliceAt(arcs, nativeEvent.locationX, nativeEvent.locationY);
        setPicked(hit === picked ? undefined : hit);
      }}
      style={styles.ring}
    >
      <Animated.View pointerEvents="none" style={{ opacity: here, transform: still ? [] : [{ rotate: here.interpolate({ inputRange: [0, 1], outputRange: ['-50deg', '0deg'] }) }, { scale: here.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
        <Svg width={SIZE} height={SIZE}>
          {arcs.map(({ id, color, from, to }) =>
            arcs.length === 1 ? (
              <Circle key={id} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={color} strokeWidth={THICK} />
            ) : (
              <Path key={id} d={outline(from, to, id === picked ? OUTER + OUT : OUTER)} fill={color} opacity={one && id !== picked ? 0.3 : 1} />
            ),
          )}
        </Svg>
        {arcs.map(({ id, icon, color, from, to }) => {
          // Only where it has some room around it.
          if (!icon || (to - from) * RADIUS < ICON + 16) return null;
          const { x, y } = point((from + to) / 2, RADIUS);
          return (
            <View key={id} style={[styles.icon, { left: x - ICON / 2, top: y - ICON / 2, opacity: one && id !== picked ? 0.3 : 1 }]}>
              <Icon name={icon} size={ICON} color={inkOn(color)} />
            </View>
          );
        })}
      </Animated.View>
      {/* The lines around the time are always there, so it stays where it is. */}
      <View pointerEvents="none" style={styles.middle}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.around, { color: colors.muted }]}>
          {one?.name}
        </Text>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.time, { color: colors.text }]}>
          {one ? atLeast(one.time) : short(total)}
        </Text>
        <Text maxFontSizeMultiplier={1.2} style={[styles.around, { color: colors.muted }]}>
          {one && share(one.time, total)}
        </Text>
      </View>
    </Pressable>
  );
}

type Arc = Slice & { from: number; to: number };

/** Clockwise from the top, in radians. Together they're the whole circle, also when apps side by side come to more than the day. */
export function arrange(slices: Slice[]): Arc[] {
  const sum = (all: number[]) => all.reduce((so, one) => so + one, 0);
  const whole = sum(slices.map(({ time }) => time));
  const sizes = slices.map(({ time }) => Math.max(time / whole, THINNEST));
  const round = sum(sizes);
  let at = 0;
  return slices.map((slice, index) => {
    const from = at;
    at += (2 * Math.PI * sizes[index]) / round;
    return { ...slice, from, to: at };
  });
}

/** Which slice is at a point, give or take a fingertip. */
export function sliceAt(arcs: Arc[], x: number, y: number): string | undefined {
  const [right, up] = [x - SIZE / 2, SIZE / 2 - y];
  if (Math.abs(Math.hypot(right, up) - RADIUS) > THICK / 2 + 12) return undefined;
  const angle = (Math.atan2(right, up) + 2 * Math.PI) % (2 * Math.PI);
  return arcs.find(({ from, to }) => angle >= from && angle < to)?.id;
}

const point = (angle: number, radius: number) => ({ x: SIZE / 2 + radius * Math.sin(angle), y: SIZE / 2 - radius * Math.cos(angle) });

/** Around a slice with round corners, whose sides run straight along the ones beside it. */
export function outline(from: number, to: number, reach = OUTER): string {
  const half = Math.sin(Math.min(Math.PI, to - from) / 2);
  // How far its sides are from the lines between slices, and then what's left for the corners at its narrow end.
  const side = Math.min(GAP / 2, half * INNER * 0.35);
  const corner = half > 0.99 ? CORNER : Math.min(CORNER, (half * INNER - side) / (1 - half));
  /** Where a corner meets the arc at this radius, and where it meets the side. */
  const bend = (radius: number, middle: number) => ({
    angle: Math.asin((side + corner) / middle),
    radius,
    along: Math.sqrt(middle ** 2 - (side + corner) ** 2),
  });
  const [outer, inner] = [bend(reach, reach - corner), bend(INNER, INNER + corner)];
  const write = ({ x, y }: { x: number; y: number }) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const onArc = (angle: number, radius: number) => write(point(angle, radius));
  /** So far along one of its two sides. */
  const onSide = (edge: number, inwards: number, along: number) => {
    const { x, y } = point(edge, along);
    return write({ x: x + inwards * side * Math.cos(edge), y: y + inwards * side * Math.sin(edge) });
  };
  const round = `A ${corner.toFixed(2)} ${corner.toFixed(2)} 0 0 1`;
  const long = (bent: number) => (to - from - 2 * bent > Math.PI ? 1 : 0);
  return [
    `M ${onArc(from + outer.angle, reach)}`,
    `A ${reach} ${reach} 0 ${long(outer.angle)} 1 ${onArc(to - outer.angle, reach)}`,
    `${round} ${onSide(to, -1, outer.along)}`,
    `L ${onSide(to, -1, inner.along)}`,
    `${round} ${onArc(to - inner.angle, INNER)}`,
    `A ${INNER} ${INNER} 0 ${long(inner.angle)} 0 ${onArc(from + inner.angle, INNER)}`,
    `${round} ${onSide(from, 1, inner.along)}`,
    `L ${onSide(from, 1, outer.along)}`,
    `${round} ${onArc(from + outer.angle, reach)} Z`,
  ].join(' ');
}

const styles = StyleSheet.create({
  ring: { alignSelf: 'center', width: SIZE, height: SIZE, marginTop: 4 - OUT, marginBottom: 12 - OUT },
  icon: { position: 'absolute' },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: OUT + THICK + 14 },
  time: { fontFamily: fonts.bold, fontSize: 36, letterSpacing: -1.2 },
  around: { minHeight: 20, fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
});
