import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Icon, type IconName } from './controls';
import { useNavigation } from './navigation';
import type { Colored } from './PickColor';
import { colorNames, hexOf, inkOn, isName, useColors, type Color, type ColorName } from './theme';

/** One of many choices, in a row that scrolls sideways. It runs out to the edges of what it's in, which are bleed away. */
export function Strip<Option extends string>({
  label,
  options,
  value,
  onChange,
  look,
  round = false,
  bleed,
  inset = bleed,
}: {
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
  look: (option: Option, selected: boolean) => { icon?: IconName; background: string; ink?: string };
  round?: boolean;
  bleed: number;
  /** From the edge to the first one. */
  inset?: number;
}) {
  // Opens at the current one, and then stays where it's scrolled to.
  const [start] = useState(() => ({ x: Math.max(0, options.indexOf(value) - 3) * (SIZE + GAP), y: 0 }));
  return (
    <ScrollView
      horizontal
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, marginHorizontal: -bleed }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: inset }}
      contentOffset={start}
    >
      {options.map(option => {
        const selected = option === value;
        const { icon, background, ink = inkOn(background) } = look(option, selected);
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option)}
            style={({ pressed }) => [styles.option, { backgroundColor: background, borderRadius: round ? SIZE / 2 : 16, opacity: pressed ? 0.7 : 1 }]}
          >
            {icon && <Icon name={icon} color={ink} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type Choice = ColorName | 'automatic' | 'more colors';

/** A colour for something: one of ours, or any other from a page of its own. With automatic also none, which leaves it to the app. */
export function ColorStrip({
  of,
  value,
  onChange,
  automatic = false,
  ...edges
}: {
  of: Colored;
  value?: Color;
  onChange: (color?: Color) => void;
  automatic?: boolean;
  bleed: number;
  inset?: number;
}) {
  const colors = useColors();
  const { open } = useNavigation();
  const options: Choice[] = [...(automatic ? ['automatic' as const] : []), 'more colors', ...colorNames];
  return (
    <Strip<Choice>
      round
      label="Color"
      options={options}
      value={value === undefined ? 'automatic' : isName(value) ? value : 'more colors'}
      onChange={choice => {
        if (choice === 'more colors') open({ name: 'color', of, value, onPick: onChange });
        else onChange(choice === 'automatic' ? undefined : choice);
      }}
      look={(choice, selected) => {
        if (choice === 'automatic') return { icon: 'auto', background: selected ? colors.button : colors.control, ink: selected ? colors.onButton : colors.text };
        if (choice === 'more colors') return selected && value ? { icon: 'palette', background: hexOf(colors, value) } : { icon: 'palette', background: colors.control, ink: colors.text };
        return { icon: selected ? 'tick' : undefined, background: colors.slices[choice] };
      }}
      {...edges}
    />
  );
}

const SIZE = 48;
const GAP = 8;

const styles = StyleSheet.create({ option: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' } });
