import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Offline, { type App, type AppTime, type Day as DayData } from '../specs/NativeOffline';
import { useBreakdown } from './breakdown';
import { AppIcon, Bar, Icon, IconButton, Tile, type IconName } from './controls';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { Ring } from './Ring';
import { fonts, hexOf, useColors, type Color } from './theme';
import { atLeast, MINUTE, share, short, spokenAtLeast } from './time';
import { useCategories } from './useCategories';
import { useKeptFresh } from './useKeptFresh';
import { useReducedMotion } from './useReducedMotion';

/** A day or more, by category and app. */
export function Day({ from = '', to = '', title = 'Today' }: { from?: string; to?: string; title?: string }) {
  const colors = useColors();
  const { open } = useNavigation();
  const { sorted } = useCategories();
  const [day, setDay] = useState<DayData>();
  const find = useBreakdown();
  useKeptFresh(useCallback(() => void Offline.getDays(from, to).then(setDay, () => {}), [from, to]));

  // Coming from the history, that's what back is for.
  const history = from === '' && <IconButton icon="history" label="History" onPress={() => open({ name: 'history' })} />;

  if (!day) return <Page title={title} action={history}>{null}</Page>;

  const { rows, brief, rest, slices } = find(day, from === '');
  const sort = (app: App) => open({ name: 'sort', app });
  const away = [
    ['home screen', day.home] as const,
    ['lock screen', day.lock] as const,
  ].flatMap(([name, time]) => (time >= MINUTE ? `${name} ${short(time)}` : []));
  const moments = brief.length > 0 && { category: BRIEF, apps: brief, time: brief.reduce((sum, { time }) => sum + time, 0) };
  // Bars go by the longest, so that they use the room there is.
  const longest = Math.max(rest, moments ? moments.time : 0, ...rows.map(({ time }) => time));
  const round = [...slices];
  if (moments) round.push({ id: 'brief', name: BRIEF.name, time: moments.time, color: colors.muted });
  if (rest >= MINUTE) round.push({ id: '', name: ELSE, time: rest, color: colors.rest });

  return (
    <Page title={title} value={rows.length === 0 ? short(day.total) : undefined} action={history}>
      {rows.length > 0 && <Ring slices={round} total={day.total} when={title[0].toLowerCase() + title.slice(1)} />}
      <View style={styles.list}>
        {rows.map((row, at) =>
          'category' in row ? (
            <GroupRow key={`in ${row.category.id}`} group={row} of={day.total} most={longest} color={slices[at].color} onApp={sort} />
          ) : (
            <AppRow key={row.id} app={row} of={day.total} most={longest} color={slices[at].color} onPress={() => sort(row)} />
          ),
        )}
        {moments && <GroupRow group={moments} of={day.total} most={longest} color={colors.muted} onApp={sort} />}
        {rest >= MINUTE && (
          <View accessible style={styles.row}>
            <Line
              picture={<Tile quiet icon="phone" />}
              name={ELSE}
              time={rest}
              of={day.total}
              most={longest}
              color={colors.rest}
              detail="Parts of Android"
            />
          </View>
        )}
        {rows.length === 0 && !moments && rest < MINUTE && <Text style={[styles.note, { color: colors.muted }]}>Nothing over a minute.</Text>}
        {away.length > 0 && <Text style={[styles.note, { color: colors.muted }]}>Not counted: {away.join(', ')}.</Text>}
        {rows.length > 0 && !Object.values(sorted.apps).some(Boolean) && (
          <Text style={[styles.note, { color: colors.muted }]}>Tap an app to choose its color or category.</Text>
        )}
      </View>
    </Page>
  );
}

const ELSE = 'Everything else';
/** Not a category, but it unfolds like one. */
const BRIEF = { name: 'Apps under 1m', icon: 'brief' } as const;

/** A category. A tap unfolds the apps in it. */
function GroupRow({
  group: { category, apps, time },
  of,
  most,
  color,
  onApp,
}: {
  group: { category: { name: string; icon: IconName; color?: Color }; apps: AppTime[]; time: number };
  of: number;
  most: number;
  color: string;
  onApp: (app: App) => void;
}) {
  const colors = useColors();
  const { sorted } = useCategories();
  const [open, setOpen] = useState(false);
  /** Has the apps in it until they've folded away. */
  const [filled, setFilled] = useState(false);
  const [height, setHeight] = useState(0);
  const unfold = useRef(new Animated.Value(0)).current;
  const still = useReducedMotion();
  const ready = height > 0;

  useEffect(() => {
    if (open && !ready) return;
    const move = Animated.timing(unfold, {
      toValue: open ? 1 : 0,
      duration: still ? 0 : open ? 240 : 180,
      easing: Easing.bezier(0.2, 0, 0, 1),
      // It moves the rows below along, which only layout can do.
      useNativeDriver: false,
    });
    move.start(({ finished }) => finished && !open && setFilled(false));
    return () => move.stop();
  }, [open, ready, still, unfold]);

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${category.name}, ${spokenAtLeast(time)}, ${share(time, of)}`}
        onPress={() => {
          setOpen(!open);
          setFilled(true);
        }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Line
          picture={<Tile icon={category.icon} color={category.color && color} />}
          name={category.name}
          time={time}
          of={of}
          most={most}
          color={color}
          mark={
            <Animated.View style={{ transform: [{ rotate: unfold.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
              <Icon name="open" size={20} color={colors.muted} />
            </Animated.View>
          }
        />
      </Pressable>
      {filled && (
        <Animated.View style={{ overflow: 'hidden', opacity: unfold, height: unfold.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }}>
          <View onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)} style={styles.unfolded}>
            {apps.map(app => {
              const own = sorted.colors[app.id];
              return <AppRow key={app.id} small app={app} of={of} most={most} color={own ? hexOf(colors, own) : color} onPress={() => onApp(app)} />;
            })}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

function AppRow({ app, of, most, color, small, onPress }: { app: AppTime; of: number; most: number; color: string; small?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${app.name}, ${spokenAtLeast(app.time)}, ${share(app.time, of)}`}
      accessibilityHint="Chooses its color and category"
      onPress={onPress}
      style={({ pressed }) => [styles.row, small && styles.smallRow, pressed && styles.pressed]}
    >
      <Line picture={<AppIcon uri={app.icon} size={small ? 32 : 44} />} name={app.name} time={app.time} of={of} most={most} color={color} small={small} />
    </Pressable>
  );
}

/** What it was, how long, and how much of the day: as a bar with its number. Small ones begin at the same edge, so all bars compare. */
function Line({
  picture,
  name,
  mark,
  time,
  of,
  most,
  color,
  detail,
  small = false,
}: {
  picture: ReactNode;
  name: string;
  /** Right after the name. */
  mark?: ReactNode;
  time: number;
  /** The whole day. */
  of: number;
  /** What has the longest bar. */
  most: number;
  /** Of the bar. */
  color: string;
  detail?: string;
  small?: boolean;
}) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const size = small && styles.smallText;
  return (
    <>
      <View style={styles.picture}>{picture}</View>
      <View style={[styles.text, small && styles.smallGap]}>
        <View style={styles.line}>
          <View style={styles.name}>
            <Text numberOfLines={1} style={[styles.nameText, size, { color: colors.text }]}>
              {name}
            </Text>
            {mark}
          </View>
          <Text style={[styles.time, size, { color: colors.text }]}>{atLeast(time)}</Text>
        </View>
        <Bar part={time / most} color={color} small={small}>
          {/* As wide for all, to keep the bars comparable. */}
          <Text style={[styles.share, { width: 38 * fontScale, color: colors.muted }]}>{share(time, of)}</Text>
        </Bar>
        {detail && <Text style={[styles.detail, { color: colors.muted }]}>{detail}</Text>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 8 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 11 },
  smallRow: { paddingVertical: 8 },
  pressed: { opacity: 0.6 },
  picture: { width: 44, alignItems: 'center' },
  text: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2 },
  smallGap: { minHeight: 32, gap: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  nameText: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 17 },
  smallText: { fontSize: 15 },
  time: { fontFamily: fonts.semibold, fontSize: 17 },
  share: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  detail: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  note: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, paddingVertical: 11 },
  // Lies free of the height it's shown at, to have its own.
  unfolded: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 8 },
});
