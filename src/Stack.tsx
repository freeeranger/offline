import { StyleSheet, View } from 'react-native';
import { pieces } from './breakdown';
import { Icon, type IconName } from './controls';
import { inkOn, useColors } from './theme';

type Piece = { id: string; time: number; color: string; /** Where there's room for it. */ icon?: IconName };

/** A whole as one line of pieces, each as long as its part of it. What's too short to see is together at the end, in grey. */
export function Stack({
  parts,
  whole,
  length,
  thick,
  across = false,
}: {
  /** In the order they're shown. */
  parts: Piece[];
  whole: number;
  length: number;
  /** As wide as there's room for if it isn't said. */
  thick?: number;
  /** From left to right, instead of from top to bottom. */
  across?: boolean;
}) {
  const colors = useColors();
  const least = across ? 6 : 4;
  const { shown, rest } = pieces(parts, whole, length, least);
  const all: Piece[] = rest > 0 && (rest * length) / whole >= 1 ? [...shown, { id: '', time: rest, color: colors.rest }] : shown;
  return (
    <View style={across ? [styles.across, { width: length, height: thick }] : [styles.down, { height: length, width: thick }]}>
      {all.map(({ id, time, color, icon }) => (
        <View key={id} style={[across ? styles.wide : styles.high, { flexGrow: time, backgroundColor: color }]}>
          {icon && across && (length * time) / whole > ICON + 14 && <Icon name={icon} size={ICON} color={inkOn(color)} />}
        </View>
      ))}
    </View>
  );
}

const ICON = 24;

const styles = StyleSheet.create({
  across: { flexDirection: 'row', gap: 4 },
  down: { alignSelf: 'stretch', gap: 2 },
  wide: { flexBasis: 0, minWidth: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  high: { flexBasis: 0, minHeight: 3, borderRadius: 6 },
});
