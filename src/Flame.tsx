import { StyleSheet, Text, View } from 'react-native';
import OfflineFlame from '../specs/OfflineFlameNativeComponent';
import { flames } from './flames';
import { between, fromTone, luminance, toTone, type Hex } from './hex';
import { useCovered } from './navigation';
import { fonts, useColors, type Colors } from './theme';
import { useReducedMotion } from './useReducedMotion';

/** From the outside in. */
type Heat = { outer: string; middle: string; inner: string; core: string };

const FIRE: Heat = { outer: '#E23A12', middle: '#FF7A1A', inner: '#FFC83D', core: '#FFF1BF' };
/** After a month. */
const HOTTEST: Heat = { outer: '#1747D6', middle: '#2E8BFF', inner: '#6FD6FF', core: '#E9FBFF' };
const MONTH = 30;

/** A fire in a colour of your own: darker and redder on the outside, nearly white in the core. */
function burning(color: string): Heat {
  const tone = toTone(color as Hex);
  const { chroma, hue } = tone;
  const light = between(0.68, tone.light, 0.86);
  // Yellow gets dirty when it's darker, and orange doesn't.
  const warm = hue > 0.8 && hue < 2 ? 0.4 : 0;
  return {
    outer: fromTone({ light: light - 0.16, chroma: chroma * 1.05, hue: hue - warm }),
    middle: fromTone({ light, chroma, hue }),
    inner: fromTone({ light: light + (1 - light) * 0.5, chroma: chroma * 0.7, hue }),
    core: fromTone({ light: 0.965, chroma: Math.min(0.035, chroma), hue }),
  };
}

/** Nothing but its shape. */
const out = ({ page }: Colors): Heat =>
  luminance(page) < 0.5
    ? { outer: '#23262D', middle: '#2E323A', inner: '#3A3E48', core: '#494E5A' }
    : { outer: '#CFCFC9', middle: '#DADAD5', inner: '#E4E4DF', core: '#EEEEEA' };

/** As wide as every flame of all sizes fits in, as part of the height. */
const WIDTH = 0.9;

/** A fire that's larger the longer the streak, with how many days that is in its core. Without any it's out. */
export function Flame({ days, height, color, moving = true, ahead = 0, number = true }: { days: number; height: number; color?: string; moving?: boolean; ahead?: number; number?: boolean }) {
  const colors = useColors();
  const still = useReducedMotion();
  const covered = useCovered();
  const lit = days > 0;
  const stage = lit ? flames.filter(flame => flame.days <= days).length - 1 : 1;
  const { middle, core } = flames[stage];
  const heat = !lit ? out(colors) : color ? burning(color) : days < MONTH ? FIRE : HOTTEST;
  const digits = String(days);
  const size = Math.round((height * core * 1.12) / Math.max(1.55, digits.length * 0.62));
  return (
    <View pointerEvents="none" style={{ width: height * WIDTH, height }}>
      {/* Android stops drawing it where it can't be seen, but not behind a page. */}
      <OfflineFlame stage={stage} {...heat} moving={lit && moving && !still && !covered} ahead={ahead} style={StyleSheet.absoluteFill} />
      {lit && number && (
        <View style={[styles.core, { bottom: height * middle - size }]}>
          <Text allowFontScaling={false} style={[styles.number, { fontSize: size, lineHeight: size * 2, letterSpacing: size * -0.03 }]}>
            {digits}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  core: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  number: { fontFamily: fonts.bold, color: '#0C0D10', includeFontPadding: false },
});
