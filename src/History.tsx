import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Offline, { type App, type History as Known } from '../specs/NativeOffline';
import { useColorsOf } from './breakdown';
import { Icon } from './controls';
import { dated, dayName, plus, WEEKDAYS, weekName, weeks, type Week } from './days';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { Stack } from './Stack';
import { Tabs } from './Tabs';
import { fonts, fromIcon, hexOf, useColors } from './theme';
import { HOUR, MINUTE, short, spoken } from './time';
import { appsIn, categoryOf, useCategories } from './useCategories';
import { useKeptFresh } from './useKeptFresh';
import { useReducedMotion } from './useReducedMotion';

/** Instead of a category. */
const ALL = 'all';

/** Every day that's known, by week: all of it, a category, or one app. */
export function History({ app }: { app?: App }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sorted } = useCategories();
  const [chosen, setChosen] = useState(ALL);
  /** With what it's of, as that changes a moment before the days do. */
  const [shown, setShown] = useState<{ of: string; known: Known }>();
  const latest = useRef(chosen);
  latest.current = chosen;

  const ids = app ? [app.id] : chosen === ALL ? null : appsIn(sorted, chosen);
  const asked = JSON.stringify(ids);
  useKeptFresh(
    useCallback(() => {
      Offline.getHistory(JSON.parse(asked)).then(known => latest.current === chosen && setShown({ of: chosen, known }), () => {});
    }, [asked, chosen]),
  );

  // Of what's shown, as the days come a moment after they're asked for.
  const category = app ? categoryOf(sorted, app) : sorted.categories.find(({ id }) => id === shown?.of);
  const given = (app && sorted.colors[app.id]) ?? category?.color;
  // What an app has of its own, or else the text's.
  const color = given ? hexOf(colors, given) : app?.color ? fromIcon(colors, app.color) : colors.text;
  const choices = sorted.categories.filter(({ id }) => appsIn(sorted, id).length > 0);
  const past = shown?.known.days ?? [];
  const parts = useParts(shown?.known);
  const today = past.at(-1)?.date ?? '';
  const all = weeks(past);
  // The same for every week, so they compare.
  const most = Math.max(MINUTE, ...past.map(({ time }) => time));

  return (
    <Page list title={app?.name ?? 'History'}>
      {!app && choices.length > 0 && (
        <Tabs
          label="Show"
          tabs={[
            { id: ALL, name: 'Everything', icon: 'all', color: colors.button },
            ...choices.map(({ id, name, icon, color }) => ({ id, name, icon, color: hexOf(colors, color) })),
          ]}
          value={chosen}
          onChange={setChosen}
        />
      )}
      <FlatList
        data={all}
        keyExtractor={({ first }) => first}
        initialNumToRender={4}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        renderItem={({ item, index }) => <WeekCard week={item} before={all[index + 1]} of={shown!.of} today={today} most={most} parts={parts} color={color} />}
        ListFooterComponent={
          past.length > 0 ? <Text style={[styles.note, { color: colors.muted }]}>Every day is kept from {dated(past[0].date, today)} on.</Text> : undefined
        }
      />
    </Page>
  );
}

type Part = { id: string; time: number; color: string };

/** What each day went to: categories, and apps without one. In the same order every day, with the most of all days first. */
function useParts(known?: Known): Map<string, Part[]> {
  const { sorted } = useCategories();
  const colorsOf = useColorsOf();
  if (!known) return new Map();
  const homes = new Map(known.apps.map(app => [app.id, categoryOf(sorted, app)?.id ?? app.id]));
  const totals = new Map<string, number>();
  const days = known.days.map(({ date, apps }) => {
    const times = new Map<string, number>();
    for (const { id, time } of apps) {
      const home = homes.get(id);
      if (!home) continue;
      times.set(home, (times.get(home) ?? 0) + time);
      totals.set(home, (totals.get(home) ?? 0) + time);
    }
    return { date, times };
  });
  const order = [...totals.keys()].sort((a, b) => totals.get(b)! - totals.get(a)!);
  const painted = colorsOf(order, known.apps);
  return new Map(days.map(({ date, times }) => [date, order.flatMap(id => (times.has(id) ? { id, time: times.get(id)!, color: painted[id] } : []))]));
}

/** How long a usual day was, and each day as a bar. The week and its days open. */
function WeekCard({
  week: { first, days, usual, early },
  before,
  of,
  today,
  most,
  parts,
  color,
}: {
  week: Week;
  before?: Week;
  /** What it's the history of. The bars rise again when that changes. */
  of: string;
  today: string;
  most: number;
  /** What's in the bars, by date. */
  parts: Map<string, Part[]>;
  /** Of bars that nothing is known to be in. */
  color: string;
}) {
  const colors = useColors();
  const { open } = useNavigation();
  const { width } = useWindowDimensions();
  const name = weekName(first, today);
  const per = early ? 'so far today' : 'a day';
  const change = !early && before?.first === plus(first, -7) ? minutes(usual) - minutes(before.usual) : undefined;
  const than = name === 'This week' ? 'last week' : 'the week before';
  const compared = change === undefined ? undefined : change === 0 ? `Same as ${than}` : `${spoken(Math.abs(change) * MINUTE)} ${change < 0 ? 'less' : 'more'} than ${than}`;
  const risen = useRising(days.length, of);
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[name, `${spoken(usual)} ${per}`, compared].filter(Boolean).join(', ')}
        accessibilityHint="Shows which apps"
        onPress={() => open({ name: 'day', from: first, to: plus(first, 6), title: name })}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <View style={styles.line}>
          <Text style={[styles.small, styles.name, { color: colors.muted }]}>{name}</Text>
          <Icon name="more" size={20} color={colors.muted} />
        </View>
        <View style={styles.line}>
          <Text style={[styles.usual, styles.name, { color: colors.text }]}>
            {short(usual)}
            <Text style={[styles.small, { color: colors.muted }]}> {per}</Text>
          </Text>
          {change !== undefined && change !== 0 && (
            <View style={[styles.change, { backgroundColor: colors.control }]}>
              <Icon name={change < 0 ? 'down' : 'up'} size={16} color={colors.text} />
              <Text maxFontSizeMultiplier={1.3} style={[styles.changed, { color: colors.text }]}>
                {brief(Math.abs(change) * MINUTE)}
              </Text>
            </View>
          )}
        </View>
      </Pressable>
      <View style={[styles.bars, { paddingHorizontal: width < 360 ? 8 : 15 }]}>
        {days.map((time, at) => {
          const date = plus(first, at);
          const title = dayName(date, today);
          const ink = date === today ? colors.text : colors.muted;
          const known = time !== undefined;
          const inside = parts.get(date) ?? [];
          const length = Math.max(3, (HEIGHT * (time ?? 0)) / most);
          return (
            <Pressable
              key={date}
              disabled={!known}
              accessible={known}
              accessibilityRole="button"
              accessibilityLabel={known ? `${title}, ${spoken(time)}` : undefined}
              onPress={() => open({ name: 'day', from: date, to: date, title })}
              style={({ pressed }) => [styles.day, pressed && styles.pressed]}
            >
              {known && (
                <>
                  <Animated.View style={[styles.over, { opacity: risen[at] }]}>
                    <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.time, { color: ink }]}>
                      {brief(time)}
                    </Text>
                  </Animated.View>
                  <View style={styles.bar}>
                    <Animated.View style={{ transform: [{ translateY: risen[at].interpolate({ inputRange: [0, 1], outputRange: [length, 0] }) }] }}>
                      <Stack parts={inside.length > 0 ? inside : [{ id: 'all', time: 1, color }]} whole={inside.length > 0 ? time : 1} length={length} />
                    </Animated.View>
                  </View>
                </>
              )}
              <Text maxFontSizeMultiplier={1.3} style={[styles.letter, date === today && styles.today, { color: ink }]}>
                {WEEKDAYS[at][0]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Short enough for where there's little room. */
const brief = (time: number) => (time < 10 * HOUR ? short(time) : `${Math.round(time / HOUR)}h`);

/** Whole ones, as they're shown. */
const minutes = (time: number) => Math.floor(time / MINUTE);

/** From 0 to 1 for each of the bars, one after the other: when they're first shown, and when what they're of changes. */
function useRising(count: number, of: string) {
  const still = useReducedMotion();
  const risen = useRef(Array.from({ length: count }, () => new Animated.Value(1))).current;
  useLayoutEffect(() => {
    if (still) return;
    risen.forEach(bar => bar.setValue(0));
    const rise = Animated.stagger(25, risen.map(bar => Animated.timing(bar, { toValue: 1, duration: 300, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true })));
    rise.start();
    return () => {
      rise.stop();
      risen.forEach(bar => bar.setValue(1));
    };
  }, [of, risen, still]);
  return risen;
}

/** Of the longest day there is. */
const HEIGHT = 124;

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, gap: 12 },
  card: { borderRadius: 28, paddingBottom: 12 },
  head: { gap: 2, paddingTop: 16, paddingBottom: 14, paddingHorizontal: 18 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingLeft: 8, paddingRight: 11, borderRadius: 15 },
  changed: { fontFamily: fonts.semibold, fontSize: 14 },
  small: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  usual: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 40, letterSpacing: -1 },
  // As high as its longest day.
  bars: { flexDirection: 'row' },
  bar: { alignSelf: 'stretch', overflow: 'hidden' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6, paddingVertical: 4, paddingHorizontal: 3 },
  // It may be a little wider than the bar.
  over: { alignSelf: 'stretch', alignItems: 'center', marginHorizontal: -6 },
  time: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
  letter: { fontFamily: fonts.medium, fontSize: 14 },
  today: { fontFamily: fonts.semibold },
  note: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, paddingHorizontal: 18, paddingTop: 4 },
  pressed: { opacity: 0.6 },
});
