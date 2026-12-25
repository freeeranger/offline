import { useLayoutEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Icon, Tile, type IconName } from './controls';
import { dayName, WEEKDAYS, weekday } from './days';
import { Flame } from './Flame';
import { ALL, type Standing } from './streaks';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { fonts, hexOf, useColors } from './theme';
import { MINUTE, roundly, short, spoken } from './time';
import { useCategories } from './useCategories';
import { useGoals, useMainGoal } from './useGoals';
import { useReducedMotion } from './useReducedMotion';

export const EVERYTHING = { name: 'Everything', icon: 'all' } as const;

/** The fire of the streak, and every goal with what's left of it today. */
export function Goals() {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const { sorted } = useCategories();
  const standings = useGoals();
  const main = useMainGoal();
  const color = main?.category && hexOf(colors, main.category.color);
  const [title, more] = main ? said(main.standing, main.category?.name) : [Object.keys(sorted.goals).length > 0 ? ' ' : 'Set a goal to light it', ''];
  return (
    <Page title="Goals">
      <View style={styles.main}>
        <Fire days={main?.standing.streak ?? 0} height={Math.max(180, Math.min(284, height * 0.33))} color={color} />
        <View accessible accessibilityLabel={[main?.standing.streak || '', title, more].filter(Boolean).join(' ')} style={styles.said}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {more !== '' && <Text style={[styles.more, { color: colors.muted }]}>{more}</Text>}
        </View>
      </View>
      {main && <Week week={main.standing.week} color={color} />}
      <View>
        <Row id={ALL} {...EVERYTHING} color={colors.button} standing={standings[ALL]} fire={false} />
        {sorted.categories.map(({ id, name, icon, color: own }) => (
          <Row key={id} id={id} name={name} icon={icon} color={hexOf(colors, own)} standing={standings[id]} />
        ))}
      </View>
    </Page>
  );
}

/** Under the fire: what its number is, or what it takes to light it. */
function said({ limit, left, streak, best }: Standing, name?: string): [string, string] {
  const record = best > 0 ? `Best: ${best} ${best === 1 ? 'day' : 'days'}` : '';
  if (streak > 0) return [streak === 1 ? 'day' : 'days in a row', name ?? (streak < best ? record : streak > 1 ? 'Your longest yet' : '')];
  if (left < 0) return [`${short(-left * MINUTE)} over today`, name ?? record];
  return [`${name ? `Keep ${name}` : 'Stay'} under ${roundly(limit)} today to light it`, record];
}

/** Flares up when it's lit. */
function Fire({ days, height, color }: { days: number; height: number; color?: string }) {
  const still = useReducedMotion();
  const flare = useRef(new Animated.Value(1)).current;
  const before = useRef(days);
  useLayoutEffect(() => {
    const lit = before.current === 0 && days > 0;
    before.current = days;
    if (!lit) return;
    flare.setValue(0);
    Animated.timing(flare, { toValue: 1, duration: 480, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true }).start();
  }, [days, flare]);
  return (
    <Animated.View
      style={[
        styles.fire,
        {
          opacity: flare.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: [{ scale: still ? 1 : flare.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.7, 1.05, 1] }) }],
        },
      ]}
    >
      <Flame days={days} height={height} color={color} />
    </Animated.View>
  );
}

/** A small flame for every day the goal was met. */
function Week({ week, color }: { week: Standing['week']; color?: string }) {
  const colors = useColors();
  const today = week.at(-1)!.date;
  return (
    <View style={styles.week}>
      {week.map(({ date, met }, at) => (
        <View
          key={date}
          accessible
          accessibilityLabel={`${dayName(date, today)}, ${met === undefined ? (date === today ? 'not over yet' : 'not known') : met ? 'goal met' : 'over the goal'}`}
          style={styles.day}
        >
          <View style={met === undefined && date !== today && styles.unknown}>
            <Flame days={met ? 7 : 0} height={48} color={color} moving={false} ahead={(at * 0.29) % 1} number={false} />
          </View>
          <Text maxFontSizeMultiplier={1.3} style={[styles.letter, { color: date === today ? colors.text : colors.muted }, date === today && styles.today]}>
            {WEEKDAYS[weekday(date)][0]}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** One goal, or something that could have one. It's on fire during a streak. */
function Row({ id, name, icon, color, standing, fire = true }: { id: string; name: string; icon: IconName; color: string; standing?: Standing; fire?: boolean }) {
  const colors = useColors();
  const { open } = useNavigation();
  const { sorted } = useCategories();
  const has = id in sorted.goals;
  const over = standing && standing.left < 0;
  const left = standing && Math.abs(standing.left) * MINUTE;
  const days = fire ? (standing?.streak ?? 0) : 0;
  const label = [
    name,
    !has && 'no goal',
    standing && `${spoken(left!)} ${over ? 'over' : 'left'} of ${spoken(standing.limit * MINUTE)}`,
    days > 0 && `${days} ${days === 1 ? 'day' : 'days'} in a row`,
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      onPress={() => open({ name: 'goal', id })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.control }]}
    >
      <View style={styles.picture}>
        {days > 0 ? (
          <View style={styles.burning}>
            <Flame days={days} height={BURNING} color={color} ahead={(id.length * 0.37 + id.charCodeAt(id.length - 1) * 0.23) % 1} />
          </View>
        ) : (
          <Tile icon={icon} color={color} />
        )}
      </View>
      <View style={styles.text}>
        <View style={styles.line}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {name}
          </Text>
          {has ? (
            standing && <Text style={[styles.left, { color: colors.text }]}>{`${short(left!)} ${over ? 'over' : 'left'}`}</Text>
          ) : (
            <Text style={[styles.none, { color: colors.muted }]}>No goal</Text>
          )}
        </View>
        {has && (
          <View style={styles.line}>
            <View style={[styles.track, { backgroundColor: colors.control }]}>
              {standing && standing.left < standing.limit && (
                <View style={[styles.used, { width: `${Math.min(100, 100 - (100 * standing.left) / standing.limit)}%`, backgroundColor: color }]} />
              )}
            </View>
            {standing && <Text style={[styles.limit, { color: colors.muted }]}>{roundly(standing.limit)}</Text>}
          </View>
        )}
      </View>
      {!has && <Icon name="more" size={20} color={colors.muted} />}
    </Pressable>
  );
}

const BURNING = 72;
const TILE = 44;

const styles = StyleSheet.create({
  main: { alignItems: 'center', gap: 10 },
  fire: { transformOrigin: 'bottom' },
  said: { alignItems: 'center', gap: 2, paddingHorizontal: 16 },
  title: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, textAlign: 'center' },
  more: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8 },
  day: { flex: 1, alignItems: 'center', gap: 4 },
  unknown: { opacity: 0 },
  letter: { fontFamily: fonts.medium, fontSize: 14 },
  today: { fontFamily: fonts.semibold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 12, borderRadius: 18 },
  picture: { width: TILE, height: TILE },
  // Its middle is where a tile's would be, and it reaches out over it.
  burning: { position: 'absolute', top: (TILE - BURNING) / 2 - 4, left: 0, right: 0, alignItems: 'center' },
  text: { flex: 1, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 17 },
  none: { fontFamily: fonts.medium, fontSize: 17 },
  left: { fontFamily: fonts.semibold, fontSize: 17 },
  track: { flex: 1, height: 14, borderRadius: 7, overflow: 'hidden' },
  used: { height: 14, minWidth: 14, borderRadius: 7 },
  // As wide as most of them, so that the bars line up.
  limit: { minWidth: 50, fontFamily: fonts.medium, fontSize: 14, textAlign: 'right' },
});
