import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Offline, { type Day } from '../specs/NativeOffline';
import { useBreakdown } from './breakdown';
import { Button, Icon, IconButton } from './controls';
import { useNavigation } from './navigation';
import { Stack } from './Stack';
import { fonts, useColors } from './theme';
import { MINUTE, parts, spoken } from './time';
import { useKeptFresh } from './useKeptFresh';

export function Home() {
  const { open } = useNavigation();
  const insets = useSafeAreaInsets();
  const [access, setAccess] = useState(() => Offline.hasUsageAccess());
  const [time, setTime] = useState<number>();
  const [day, setDay] = useState<Day>();

  useKeptFresh(
    useCallback(() => {
      const allowed = Offline.hasUsageAccess();
      setAccess(allowed);
      // A failed read keeps the last number: the next one is seconds away.
      if (!allowed) return;
      Offline.getScreenTimeToday().then(setTime, () => {});
      // Takes longer the first time, so the number doesn't wait for it.
      Offline.getDays('', '').then(setDay, () => {});
    }, []),
  );

  return (
    <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.middle}>{access ? time !== undefined && <Today time={time} day={day} onPress={() => open({ name: 'day' })} /> : <AskForAccess />}</View>
      <View style={[styles.settings, { top: insets.top + 10, right: insets.right + 16 }]}>
        <IconButton icon="settings" label="Settings" onPress={() => open({ name: 'settings' })} />
      </View>
    </View>
  );
}

const UNIT = 0.42;

/** Widths in Figtree Bold, as parts of the font size. */
const DIGIT = 0.62;
const UNIT_WIDTH = { h: 0.6 * UNIT, m: 0.9 * UNIT } as Record<string, number>;
const GAP = 0.14;

function Today({ time, day, onPress }: { time: number; day?: Day; onPress: () => void }) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const shown = parts(time);
  const ems = shown.reduce((sum, { value, unit }) => sum + value.length * DIGIT + UNIT_WIDTH[unit], (shown.length - 1) * GAP);
  const size = Math.floor(Math.min((width - 48) / ems, height * 0.4, 136));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${spoken(time)} of screen time today`}
      accessibilityHint="Shows which apps"
      hitSlop={24}
      onPress={onPress}
      style={({ pressed }) => [styles.today, pressed && styles.pressed]}
    >
      {/* Already as large as the screen allows, so the phone's text size leaves it alone. */}
      <View style={[styles.time, { gap: size * GAP }]}>
        {shown.map(({ value, unit }) => (
          <Text key={unit} allowFontScaling={false} style={[styles.value, { color: colors.text, fontSize: size, letterSpacing: size * -0.03 }]}>
            {value}
            <Text style={{ fontSize: size * UNIT, letterSpacing: 0 }}>{unit}</Text>
          </Text>
        ))}
      </View>
      <Split day={day} length={Math.min(width - 88, 340)} />
      <View style={styles.caption}>
        <Text style={[styles.captionText, { color: colors.muted }]}>today</Text>
        <Icon name="more" size={20} color={colors.muted} />
      </View>
    </Pressable>
  );
}

/** What the day went to, in the colours of the day's page. */
function Split({ day, length }: { day?: Day; length: number }) {
  const find = useBreakdown();
  const seen = useRef(new Animated.Value(0)).current;
  const here = day !== undefined && day.total >= MINUTE;
  useEffect(() => {
    if (here) Animated.timing(seen, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [here, seen]);
  const slices = here ? find(day, true).slices : [];
  return (
    // There from the start, so that nothing moves when it is.
    <Animated.View style={[styles.split, { opacity: seen }]}>
      {here && <Stack across parts={slices} whole={day.total} length={length} thick={THICK} />}
    </Animated.View>
  );
}

const THICK = 44;

function AskForAccess() {
  const colors = useColors();
  return (
    <View style={styles.ask}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        Let offline see your screen time
      </Text>
      <Text style={[styles.body, { color: colors.muted }]}>
        Find offline in the list, turn on usage access and come back. What it reads never leaves your phone.
      </Text>
      <Button label="Open usage access" onPress={() => Offline.openUsageAccess()} />
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => Offline.openAppInfo()} style={({ pressed }) => pressed && styles.pressed}>
        <Text style={[styles.hint, { color: colors.muted }]}>
          Switch greyed out? In <Text style={{ color: colors.text }}>app info</Text>, tap ⋮ and allow restricted settings.
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  settings: { position: 'absolute' },
  today: { alignItems: 'center' },
  time: { flexDirection: 'row', alignItems: 'baseline' },
  value: { fontFamily: fonts.bold, includeFontPadding: false },
  split: { height: THICK, marginTop: 12, marginBottom: 20 },
  // The arrow hangs out to the right, so the word itself stays in the middle.
  caption: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 22 },
  captionText: { fontFamily: fonts.medium, fontSize: 20 },
  ask: { maxWidth: 380, gap: 20 },
  title: { fontFamily: fonts.semibold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  body: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 26, marginBottom: 8 },
  hint: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  pressed: { opacity: 0.6 },
});
