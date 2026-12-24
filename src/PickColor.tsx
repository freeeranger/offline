import { memo, useCallback, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bar, Button, Field, Icon, Segments } from './controls';
import { Eyedropper } from './Eyedropper';
import { contrast, fromHsv, parseHex, toHsv, type Hex, type Hsv } from './hex';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { Hues, Shades } from './Spectrum';
import { steps, tailwind } from './tailwind';
import { fonts, hexOf, inkOn, isName, palettes, useColors, type Color } from './theme';

/** What a colour is for. */
export type Colored = {
  name: string;
  picture: (color?: string) => ReactNode;
  /** Its own, or the ones in it: the eyedropper starts on their pictures. */
  apps: string[];
};

const TABS = { Tailwind: 'grid', Custom: 'custom', Eyedropper: 'picker' } as const;

type Family = { name: string; shades: { name: string; hex: Hex }[] };
const families: Family[] = [
  ...Object.entries(tailwind).map(([name, shades]) => ({ name, shades: shades.map((hex, at) => ({ name: `${name}-${steps[at]}`, hex })) })),
  {
    // They say it themselves.
    name: '',
    shades: [
      { name: 'white', hex: '#FFFFFF' },
      { name: 'black', hex: '#000000' },
    ],
  },
];
const nameOf = (hex: Hex) => families.flatMap(({ shades }) => shades).find(shade => shade.hex === hex)?.name;

/** Any colour at all: one of Tailwind's, by eye or hex, or out of a picture. It's only given with Done. */
export function PickColor({ of, value, onPick }: { of: Colored; value?: Color; onPick: (color: Color) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { back } = useNavigation();
  const [color, setColor] = useState(value);
  const hex = color && hexOf(colors, color);
  /** Where the picker is. It says more than the colour: black and the greys have a hue here too. */
  const [spot, setSpot] = useState<Hsv>(() => toHsv(hex ?? tailwind.sky[4]));
  /** Without the #. */
  const [typed, setTyped] = useState(hex?.slice(1) ?? '');
  const [tab, setTab] = useState<keyof typeof TABS>(value && !isName(value) && !nameOf(value) ? 'Custom' : 'Tailwind');

  const show = useCallback((next: Hex) => {
    setColor(next);
    setTyped(next.slice(1));
  }, []);
  const pick = useCallback(
    (next: Hex) => {
      show(next);
      setSpot(old => toHsv(next, old.hue));
    },
    [show],
  );
  const move = (next: Hsv) => {
    setSpot(next);
    show(fromHsv(next));
  };
  const type = (text: string) => {
    const digits = text.replace(/[^\da-f]/gi, '').slice(0, 6);
    setTyped(digits);
    const next = parseHex(digits);
    if (!next) return;
    setColor(next);
    setSpot(old => toHsv(next, old.hue));
  };

  return (
    <Page
      list
      title="Color"
      action={
        <View style={styles.done}>
          <Button
            small
            label="Done"
            // Halfway through typing one.
            disabled={!color || !parseHex(typed)}
            onPress={() => {
              onPick(color!);
              back();
            }}
          />
        </View>
      }
    >
      <View style={[styles.column, styles.top]}>
        <Preview of={of} color={color} />
        <Segments
          label="Colors"
          options={TABS}
          value={tab}
          onChange={next => {
            setTab(next);
            setTyped(hex?.slice(1) ?? '');
          }}
        />
      </View>
      {tab === 'Tailwind' ? (
        <FlatList
          data={families}
          keyExtractor={({ name }) => name}
          initialNumToRender={14}
          contentContainerStyle={[styles.column, styles.families, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => <Shaded family={item} chosen={item.shades.find(shade => shade.hex === color)?.hex} onPick={pick} />}
        />
      ) : tab === 'Eyedropper' ? (
        <ScrollView contentContainerStyle={[styles.column, styles.filling, { paddingBottom: insets.bottom + 24 }]}>
          <Eyedropper apps={of.apps} onPick={pick} />
        </ScrollView>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.column, styles.custom, { paddingBottom: insets.bottom + 24 }]}>
          <Field code icon="hex" label="Hex" value={typed} onChange={type} />
          <Shades spot={spot} onMove={move} />
          <Hues spot={spot} onMove={move} />
        </ScrollView>
      )}
    </Page>
  );
}

/** How it'll look in the day. */
function Preview({ of: { name, picture }, color }: { of: Colored; color?: Color }) {
  const colors = useColors();
  const hex = color && hexOf(colors, color);
  const called = !color ? 'Automatic' : isName(color) ? color : (nameOf(color) ?? color);
  // Ours are made for both. Any other stays the same, and can get lost in one of them.
  const lost = color && !isName(color) && (['dark', 'light'] as const).find(mode => contrast(color, palettes[mode].page) < 1.5);
  const warning = lost && `Hard to see in ${lost} mode`;
  return (
    <View accessible accessibilityLabel={[name, called, warning].filter(Boolean).join(', ')} style={styles.preview}>
      {picture(hex)}
      <View style={styles.text}>
        <View style={styles.line}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {name}
          </Text>
          <Text style={[styles.called, { color: colors.muted }]}>{called}</Text>
        </View>
        <Bar part={0.62} color={hex ?? colors.rest} />
        {warning && <Text style={[styles.warning, { color: colors.muted }]}>{warning}</Text>}
      </View>
    </View>
  );
}

/** One colour in all its shades, light to dark. */
const Shaded = memo(function Shaded({ family, chosen, onPick }: { family: Family; chosen?: Hex; onPick: (hex: Hex) => void }) {
  const colors = useColors();
  return (
    <View style={styles.family}>
      {family.name !== '' && (
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.familyName, { color: colors.muted }]}>
          {family.name}
        </Text>
      )}
      <View style={styles.shades}>
        {family.shades.map(({ name, hex }) => (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={name}
            accessibilityState={{ checked: hex === chosen }}
            onPress={() => onPick(hex)}
            style={({ pressed }) => [styles.shade, { backgroundColor: hex, opacity: pressed ? 0.7 : 1 }]}
          >
            {hex === chosen && <Icon name="tick" size={20} color={inkOn(hex)} />}
          </Pressable>
        ))}
        {/* The lightest and darkest could be the page's own colour. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline, { borderColor: colors.outline }]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  done: { marginRight: 8 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24 },
  top: { gap: 8, paddingTop: 8, paddingBottom: 16 },
  families: { gap: 8 },
  custom: { gap: 16 },
  filling: { flexGrow: 1 },
  // As high with a warning as without.
  preview: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 76 },
  text: { flex: 1, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 17 },
  called: { fontFamily: fonts.medium, fontSize: 15 },
  warning: { position: 'absolute', top: '100%', left: 0, right: 0, paddingTop: 4, fontFamily: fonts.medium, fontSize: 13 },
  family: { flexDirection: 'row', alignItems: 'center' },
  familyName: { width: 64, fontFamily: fonts.medium, fontSize: 13 },
  shades: { flex: 1, flexDirection: 'row', borderRadius: 12, overflow: 'hidden' },
  shade: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  outline: { borderRadius: 12, borderWidth: 1 },
});
