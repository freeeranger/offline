import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, TextInput, View, type AccessibilityRole, type AccessibilityState } from 'react-native';
import { icons } from './icons';
import { fonts, inkOn, useColors } from './theme';

export type IconName = keyof typeof icons;

/** Decoration: what it stands for is always said in words too. */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return <Image source={icons[name]} style={{ width: size, height: size }} tintColor={color} />;
}

export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, { backgroundColor: pressed ? colors.control : colors.card }]}
    >
      <Icon name={icon} color={colors.text} />
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  small = false,
  quiet = false,
  disabled = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  small?: boolean;
  quiet?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  const ink = quiet ? colors.text : colors.onButton;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={small ? 6 : 0}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        { backgroundColor: quiet ? colors.control : colors.button, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
      ]}
    >
      {icon && <Icon name={icon} size={18} color={ink} />}
      <Text style={[small ? styles.smallLabel : styles.label, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

/** An app's own picture. */
export const AppIcon = ({ uri, size = 44 }: { uri: string; size?: number }) => <Image source={{ uri }} style={{ width: size, height: size }} />;

/** An icon where an app would have its picture, on a colour if it has one. */
export function Tile({ icon, size = 44, color, quiet = false }: { icon: IconName; size?: number; color?: string; quiet?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color ?? colors.control }]}>
      <Icon name={icon} size={size * 0.55} color={color ? inkOn(color) : quiet ? colors.muted : colors.text} />
    </View>
  );
}

/** How much of a whole something is, with what's said about it right after. Even the least is a dot. */
export function Bar({ part, color, small = false, children }: { part: number; color: string; small?: boolean; children?: ReactNode }) {
  const thick = small ? 10 : 14;
  const long = Math.min(1, part);
  return (
    <View style={styles.bar}>
      <View style={{ flexGrow: long, height: thick, minWidth: thick, borderRadius: thick / 2, backgroundColor: color }} />
      {children}
      <View style={{ flexGrow: 1 - long }} />
    </View>
  );
}

/** A line in a list that does something when tapped. */
export function Item({
  picture,
  name,
  detail,
  end,
  role = 'button',
  state,
  label,
  onPress,
}: {
  picture: ReactNode;
  name: string;
  detail?: string;
  end?: ReactNode;
  role?: AccessibilityRole;
  state?: AccessibilityState;
  /** What a screen reader says, if not the name and detail. */
  label?: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={state}
      accessibilityLabel={label ?? (detail ? `${name}, ${detail}` : name)}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.control }]}
    >
      {picture}
      <View style={styles.itemText}>
        <Text numberOfLines={1} style={[styles.itemName, { color: colors.text }]}>
          {name}
        </Text>
        {detail !== undefined && (
          <Text numberOfLines={1} style={[styles.itemDetail, { color: colors.muted }]}>
            {detail}
          </Text>
        )}
      </View>
      {end}
    </Pressable>
  );
}

const CODE = { autoCorrect: false, autoCapitalize: 'characters', keyboardType: 'visible-password' } as const;

/** A line to type on. The label shows while it's empty. */
export function Field({
  icon,
  label,
  value,
  onChange,
  limit,
  code = false,
}: {
  icon: IconName;
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit?: number;
  /** It isn't words: the keyboard has digits at hand, and doesn't correct or suggest. */
  code?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.field, { backgroundColor: colors.control }]}>
      <Icon name={icon} size={22} color={colors.muted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChange}
        maxLength={limit}
        {...(code && CODE)}
        returnKeyType="done"
        cursorColor={colors.text}
        selectionColor={colors.selected}
        style={[styles.input, { color: colors.text }]}
      />
    </View>
  );
}

const INSET = 3;

/** One of a few choices, side by side. */
export function Segments<Option extends string>({
  label,
  options,
  value,
  onChange,
  unavailable = [],
}: {
  label: string;
  /** Each with its icon. */
  options: Record<Option, IconName>;
  value: string;
  onChange: (option: Option) => void;
  unavailable?: readonly string[];
}) {
  const colors = useColors();
  const names = Object.keys(options) as Option[];
  const [width, setWidth] = useState(0);
  const segment = (width - 2 * INSET) / names.length;
  const at = Math.max(0, names.findIndex(name => name === value)) * segment;
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  useEffect(() => {
    if (width === 0) return;
    if (placed.current) {
      Animated.spring(x, { toValue: at, stiffness: 420, damping: 38, mass: 1, useNativeDriver: true }).start();
    } else {
      placed.current = true;
      x.setValue(at);
    }
  }, [at, width, x]);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[styles.segments, { backgroundColor: colors.control }]}
    >
      {width > 0 && (
        <Animated.View
          style={[styles.thumb, { width: segment, backgroundColor: colors.selected, transform: [{ translateX: x }] }]}
        />
      )}
      {names.map(option => {
        const selected = option === value;
        const ink = selected ? colors.text : colors.muted;
        const disabled = unavailable.includes(option);
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option)}
            style={({ pressed }) => [styles.segment, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
          >
            <Icon name={options[option]} size={22} color={ink} />
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.choice, { color: ink }]}>
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', gap: 8, minHeight: 56, paddingHorizontal: 28, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 17 },
  smallLabel: { fontFamily: fonts.semibold, fontSize: 15 },
  choice: { fontFamily: fonts.semibold, fontSize: 14 },
  tile: { alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18 },
  itemText: { flex: 1 },
  itemName: { fontFamily: fonts.medium, fontSize: 17 },
  itemDetail: { fontFamily: fonts.medium, fontSize: 14 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 16, borderRadius: 18 },
  input: { flex: 1, alignSelf: 'stretch', paddingVertical: 12, paddingRight: 16, paddingLeft: 0, fontFamily: fonts.medium, fontSize: 17 },
  segments: { flexDirection: 'row', borderRadius: 14, padding: INSET },
  thumb: { position: 'absolute', top: INSET, bottom: INSET, left: INSET, borderRadius: 11 },
  segment: { flex: 1, minHeight: 64, gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
