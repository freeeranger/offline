import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Offline, { type Total } from '../specs/NativeOffline';
import { Button, Icon, IconButton, Tile, type IconName } from './controls';
import { dateNow } from './days';
import { EVERYTHING } from './Goals';
import { ALL, goalOn, longer, minutes, neat, setGoal, shorter, suggest, withoutGoal } from './streaks';
import { useNavigation } from './navigation';
import { Sheet } from './Sheet';
import { fonts, hexOf, useColors } from './theme';
import { MINUTE, parts, spoken } from './time';
import { useCategories } from './useCategories';
import { appsOf } from './useGoals';
import { useFinger } from './useFinger';

const DAYS = 14;
const HEIGHT = 172;

/** How long everything or a category may take a day, next to how long it took. Only Done sets it. */
export function SetGoal({ id }: { id: string }) {
  const colors = useColors();
  const { back } = useNavigation();
  const { sorted, change } = useCategories();
  const category = sorted.categories.find(one => one.id === id);
  const { name, icon } = category ?? EVERYTHING;
  const color = category ? hexOf(colors, category.color) : colors.button;
  const [had] = useState(sorted.goals[id]);
  /** The last ones that are over. */
  const [days, setDays] = useState<Total[]>();
  const [limit, setLimit] = useState(() => had && goalOn(had, dateNow()));

  useEffect(() => {
    const show = (known: Total[]) => {
      setDays(known);
      setLimit(now => now ?? suggest(known, id === ALL ? 180 : 60));
    };
    Offline.getTotals(appsOf(sorted, id)).then(all => show(all.slice(0, -1).slice(-DAYS)), () => show([]));
    // Only as it opens.
  }, []);

  const move = (by: (limit: number) => number) => setLimit(now => now && by(now));
  const done = () => {
    if (limit) change(now => ({ ...now, goals: setGoal(now.goals, id, limit, dateNow()) }));
    back();
  };
  const remove = () => {
    change(now => ({ ...now, goals: withoutGoal(now.goals, id) }));
    back();
  };

  return (
    <Sheet
      header={
        <View style={styles.head}>
          <Tile icon={icon} color={color} />
          <Text numberOfLines={1} accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
            {name}
          </Text>
          {had && <IconButton icon="remove" label="Remove goal" onPress={remove} />}
        </View>
      }
    >
      <View style={styles.content}>
        {days?.length !== 0 && <Days days={days ?? []} limit={limit} color={color} onChange={setLimit} />}
        <View style={styles.set}>
          <Step icon="less" label="Less" onStep={() => move(shorter)} />
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={limit ? `${spoken(limit * MINUTE)} a day at most` : undefined} style={styles.limit}>
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.number, { color: colors.text }]}>
              {limit
                ? parts(limit * MINUTE).map(({ value, unit }, at) => (
                    <Text key={unit}>
                      {at > 0 && ' '}
                      {value}
                      <Text style={styles.unit}>{unit}</Text>
                    </Text>
                  ))
                : ' '}
            </Text>
            <Text style={[styles.note, { color: colors.muted }]}>a day at most</Text>
          </View>
          <Step icon="add" label="More" onStep={() => move(longer)} />
        </View>
        <Button label="Done" disabled={!limit} onPress={done} />
      </View>
    </Sheet>
  );
}

/** The last days as bars, with the goal as a line over them that a finger can move. */
function Days({ days, limit = 0, color, onChange }: { days: Total[]; limit?: number; color: string; onChange: (limit: number) => void }) {
  const colors = useColors();
  const times = days.map(({ time }) => minutes(time));
  const most = Math.max(60, ...times);
  /** What the top is while a finger is on it, as the line would run away from it otherwise. */
  const [held, setHeld] = useState<number>();
  const top = held ?? Math.max(most, limit) * ROOM;
  const finger = useFinger(
    (_, y) => days.length > 0 && onChange(Math.min(neat((1 - y / HEIGHT) * top), neat(top / ROOM))),
    on => setHeld(on ? top : undefined),
  );
  const kept = times.filter(time => time <= limit).length;
  return (
    <View style={styles.past}>
      <View
        {...finger}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Goal"
        accessibilityValue={{ text: spoken(limit * MINUTE) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => onChange((nativeEvent.actionName === 'increment' ? longer : shorter)(limit))}
        style={styles.chart}
      >
        <View pointerEvents="none" style={styles.bars}>
          {times.map((time, at) => (
            <View key={days[at].date} style={[styles.bar, { height: Math.max(4, (HEIGHT * time) / top), backgroundColor: time <= limit ? color : colors.rest }]} />
          ))}
        </View>
        {limit > 0 && (
          <View pointerEvents="none" style={[styles.line, { bottom: (HEIGHT * limit) / top - LINE / 2 - RING, borderColor: colors.card, backgroundColor: colors.text }]}>
            <View style={[styles.grip, { borderColor: colors.card, backgroundColor: colors.text }]} />
          </View>
        )}
      </View>
      <Text style={[styles.note, { color: colors.muted }]}>
        {times.length > 1 ? `You did this on ${kept === times.length ? 'all' : kept === 0 ? 'none' : kept} of the last ${times.length} days` : ' '}
      </Text>
    </View>
  );
}

/** Above the longest day. */
const ROOM = 1.08;

/** Goes on for as long as it's held. */
function Step({ icon, label, onStep }: { icon: IconName; label: string; onStep: () => void }) {
  const colors = useColors();
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => stop, []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onStep}
      delayLongPress={350}
      onLongPress={() => {
        stop();
        timer.current = setInterval(onStep, 90);
      }}
      onPressOut={stop}
      style={({ pressed }) => [styles.step, { backgroundColor: pressed ? colors.selected : colors.control }]}
    >
      <Icon name={icon} size={26} color={colors.text} />
    </Pressable>
  );
}

const LINE = 4;
/** Keeps it apart from the bars. */
const RING = 3;
const GRIP = 18;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 20, letterSpacing: -0.2 },
  content: { paddingHorizontal: 12, paddingTop: 8, gap: 20 },
  past: { gap: 12 },
  chart: { height: HEIGHT },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 5 },
  bar: { flex: 1, maxWidth: 40, borderRadius: 7 },
  line: { position: 'absolute', left: -8, right: -8, height: LINE + 2 * RING, borderWidth: RING, borderRadius: LINE / 2 + RING, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 50, height: GRIP + 2 * RING, borderWidth: RING, borderRadius: GRIP / 2 + RING, marginVertical: -GRIP },
  set: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  limit: { flex: 1, alignItems: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 48, lineHeight: 54, letterSpacing: -1.4 },
  unit: { fontSize: 25, letterSpacing: 0 },
  note: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
