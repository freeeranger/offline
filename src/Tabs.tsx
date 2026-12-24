import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { Icon, type IconName } from './controls';
import { contrast } from './hex';
import { fonts, inkOn, useColors } from './theme';
import { useReducedMotion } from './useReducedMotion';

export type Tab = { id: string; name: string; icon: IconName; color: string };

/** What a page is showing. The chosen one says its name, the others wait as icons in their own colours. */
export function Tabs({ label, tabs, value, onChange }: { label: string; tabs: Tab[]; value: string; onChange: (id: string) => void }) {
  const row = useRef<ScrollViewInstance>(null);
  return (
    <ScrollView
      ref={row}
      horizontal
      accessibilityRole="tablist"
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={styles.content}
    >
      {tabs.map((tab, at) => (
        <Pill
          key={tab.id}
          tab={tab}
          chosen={tab.id === value}
          onPress={() => {
            onChange(tab.id);
            // With the one before it still in sight.
            row.current?.scrollTo({ x: Math.max(0, at - 1) * (SIZE + GAP), animated: true });
          }}
        />
      ))}
    </ScrollView>
  );
}

function Pill({ tab: { name, icon, color }, chosen, onPress }: { tab: Tab; chosen: boolean; onPress: () => void }) {
  const colors = useColors();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  const unfold = useRef(new Animated.Value(chosen ? 1 : 0)).current;
  const ink = inkOn(color);

  useEffect(() => {
    // Its width moves the others along, which only layout can do.
    const move = Animated.timing(unfold, { toValue: chosen ? 1 : 0, duration: still ? 0 : 220, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [chosen, still, unfold]);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={name}
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: colors.card }, pressed && styles.pressed]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: unfold }]} />
      <View style={styles.icon}>
        <Icon name={icon} size={22} color={chosen ? ink : contrast(color, colors.card) < 3 ? colors.text : color} />
      </View>
      <Animated.View style={{ height: SIZE, opacity: unfold, width: unfold.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) }}>
        {/* Free of the width it's shown at, to have its own. */}
        <View style={styles.room}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            onLayout={({ nativeEvent }) => setWidth(Math.ceil(nativeEvent.layout.width))}
            style={[styles.name, { color: ink }]}
          >
            {name}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const SIZE = 44;
const GAP = 8;

const styles = StyleSheet.create({
  // The list below would take its height.
  row: { flexGrow: 0, flexShrink: 0 },
  content: { gap: GAP, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  pill: { flexDirection: 'row', height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden' },
  pressed: { opacity: 0.7 },
  icon: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  room: { position: 'absolute', left: 0, width: 200, height: SIZE, flexDirection: 'row', alignItems: 'center' },
  name: { flexShrink: 1, paddingRight: 18, marginLeft: -2, fontFamily: fonts.semibold, fontSize: 16 },
});
