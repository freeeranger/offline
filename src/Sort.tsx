import { StyleSheet, Text, View } from 'react-native';
import type { App } from '../specs/NativeOffline';
import { AppIcon, Icon, IconButton, Item, Tile } from './controls';
import { useNavigation } from './navigation';
import { Sheet } from './Sheet';
import { ColorStrip } from './Strip';
import { fonts, hexOf, useColors } from './theme';
import { categoryOf, put, tint, useCategories } from './useCategories';

/** An app's colour, and which category it's in. */
export function Sort({ app }: { app: App }) {
  const colors = useColors();
  const { open, back } = useNavigation();
  const { sorted, change } = useCategories();
  const current = categoryOf(sorted, app)?.id ?? '';

  const choose = (category: string) => {
    if (category !== current) change(now => put(now, [app.id], category));
    back();
  };
  const tick = <Icon name="tick" color={colors.text} />;

  return (
    <Sheet
      header={
        <View style={styles.app}>
          <AppIcon uri={app.icon} />
          <Text numberOfLines={1} accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
            {app.name}
          </Text>
          <IconButton icon="history" label="History" onPress={() => open({ name: 'history', app })} />
        </View>
      }
    >
      <View style={styles.colors}>
        <ColorStrip
          automatic
          of={{ name: app.name, picture: () => <AppIcon uri={app.icon} />, apps: [app.id] }}
          value={sorted.colors[app.id]}
          onChange={color => change(now => tint(now, app.id, color))}
          bleed={8}
          inset={20}
        />
      </View>
      {sorted.categories.map(({ id, name, icon, color }) => (
        <Item
          key={id}
          role="radio"
          state={{ checked: id === current }}
          picture={<Tile icon={icon} size={40} color={hexOf(colors, color)} />}
          name={name}
          end={id === current && tick}
          onPress={() => choose(id)}
        />
      ))}
      {sorted.categories.length > 0 && (
        <Item
          role="radio"
          state={{ checked: current === '' }}
          picture={<Tile quiet icon="none" size={40} />}
          name="No category"
          end={current === '' && tick}
          onPress={() => choose('')}
        />
      )}
      <Item
        picture={<Tile icon="add" size={40} />}
        name="New category"
        onPress={() => {
          back();
          open({ name: 'category', app: app.id });
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  app: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  colors: { paddingBottom: 12 },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 20, letterSpacing: -0.2 },
});
