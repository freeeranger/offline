import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Icon, Item, Tile } from './controls';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { fonts, hexOf, useColors } from './theme';
import { categoryOf, useCategories } from './useCategories';

/** All of them, to change or add to. */
export function Categories() {
  const colors = useColors();
  const { open } = useNavigation();
  const { sorted, apps, loadApps } = useCategories();
  useEffect(loadApps, [loadApps]);

  const counts: Record<string, number> = {};
  for (const app of apps ?? []) {
    const id = categoryOf(sorted, app)?.id;
    if (id !== undefined) counts[id] = (counts[id] ?? 0) + 1;
  }

  const none = sorted.categories.length === 0;
  return (
    <Page title="Categories">
      {none && <Text style={[styles.none, { color: colors.muted }]}>Put apps together to see their time as one.</Text>}
      <View>
        {sorted.categories.map(({ id, name, icon, color }) => {
          const count = counts[id] ?? 0;
          return (
            <Item
              key={id}
              picture={<Tile icon={icon} color={hexOf(colors, color)} />}
              name={name}
              label={apps ? `${name}, ${count} ${count === 1 ? 'app' : 'apps'}` : name}
              end={
                <View style={styles.end}>
                  {apps && <Text style={[styles.count, { color: colors.muted }]}>{count}</Text>}
                  <Icon name="more" size={20} color={colors.muted} />
                </View>
              }
              onPress={() => open({ name: 'category', id })}
            />
          );
        })}
      </View>
      <Button quiet={!none} icon="add" label="New category" onPress={() => open({ name: 'category' })} />
    </Page>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 26, paddingHorizontal: 8 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontFamily: fonts.medium, fontSize: 17 },
});
