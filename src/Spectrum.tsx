import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { between, fromHsv, type Hsv } from './hex';
import { useFinger } from './useFinger';

const THUMB = 32;
const percent = (part: number) => `${Math.round(100 * part)}%`;

/** Every shade of a hue: more colour to the right, more light to the top. */
export function Shades({ spot, onMove }: { spot: Hsv; onMove: (spot: Hsv) => void }) {
  const { hue, saturation, value } = spot;
  return (
    <Surface
      accessibilityLabel="Shade"
      accessibilityValue={{ text: `${percent(saturation)} saturation, ${percent(value)} brightness` }}
      style={styles.shades}
      background={fromHsv({ hue, saturation: 1, value: 1 })}
      x={saturation}
      y={1 - value}
      color={fromHsv(spot)}
      onMove={(x, y) => onMove({ hue, saturation: x, value: 1 - y })}
      paint={(left, top) => (
        <>
          <Defs>
            <LinearGradient id="white" x1={left} x2={1 - left} y1={0} y2={0}>
              <Stop offset={0} stopColor="#FFFFFF" />
              <Stop offset={1} stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id="black" x1={0} x2={0} y1={top} y2={1 - top}>
              <Stop offset={0} stopColor="#000000" stopOpacity={0} />
              <Stop offset={1} stopColor="#000000" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#white)" />
          <Rect width="100%" height="100%" fill="url(#black)" />
        </>
      )}
    />
  );
}

const STEP = 10;

export function Hues({ spot, onMove }: { spot: Hsv; onMove: (spot: Hsv) => void }) {
  return (
    <Surface
      accessibilityRole="adjustable"
      accessibilityLabel="Hue"
      accessibilityValue={{ min: 0, max: 360, now: Math.round(spot.hue) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => onMove({ ...spot, hue: between(0, spot.hue + (nativeEvent.actionName === 'increment' ? STEP : -STEP), 360) })}
      style={styles.hues}
      x={spot.hue / 360}
      y={0}
      color={fromHsv({ hue: spot.hue, saturation: 1, value: 1 })}
      onMove={x => onMove({ ...spot, hue: 360 * x })}
      paint={left => (
        <>
          <Defs>
            <LinearGradient id="hues" x1={left} x2={1 - left} y1={0} y2={0}>
              {[0, 60, 120, 180, 240, 300, 360].map(hue => (
                <Stop key={hue} offset={hue / 360} stopColor={fromHsv({ hue, saturation: 1, value: 1 })} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hues)" />
        </>
      )}
    />
  );
}

/** Something to move a thumb over. Where it is goes from 0 to 1 both ways, with the thumb always whole. */
function Surface({
  x,
  y,
  color,
  background,
  paint,
  onMove,
  style,
  ...rest
}: Omit<ViewProps, 'style'> & {
  x: number;
  y: number;
  /** Of the thumb. */
  color: string;
  background?: string;
  /** Given how far from the edges the thumb's middle stays, as a part of the width and of the height. */
  paint: (left: number, top: number) => ReactNode;
  onMove: (x: number, y: number) => void;
  style: StyleProp<ViewStyle>;
}) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const room = { x: Math.max(1, width - THUMB), y: Math.max(1, height - THUMB) };
  const touch = useFinger((left, top) => onMove(between(0, (left - THUMB / 2) / room.x, 1), between(0, (top - THUMB / 2) / room.y, 1)));
  // Only drawn again for another size, not for every move.
  const painted = useMemo(
    () =>
      width > 0 && (
        <Svg width={width} height={height}>
          {paint(THUMB / 2 / width, THUMB / 2 / height)}
        </Svg>
      ),
    [width, height],
  );

  return (
    <View accessible {...rest} {...touch} onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)} style={style}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.paint, { backgroundColor: background }]}>
        {painted}
      </View>
      {width > 0 && <View pointerEvents="none" style={[styles.thumb, { left: x * room.x, top: y * (height - THUMB), backgroundColor: color }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  shades: { aspectRatio: 1.3 },
  hues: { height: THUMB },
  paint: { borderRadius: THUMB / 2, overflow: 'hidden' },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.2), 0 1px 6px rgba(0, 0, 0, 0.3)',
  },
});
