import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { App } from '../specs/NativeOffline';
import { AppIcon, Button, Field, Icon, IconButton, Item, Tile } from './controls';
import { categoryIcons } from './icons';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { ColorStrip, Strip } from './Strip';
import { fonts, hexOf, useColors } from './theme';
import { categoryOf, nextColor, put, remove, save, useCategories, type Category as CategoryData } from './useCategories';

/**
 * A category's name, icon, colour and apps. Changes to one that exists count at once. A new one (without id) is only made by
 * its button, and starts with app in it.
 */
export function Category({ id, app: first }: { id?: string; app?: string }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { back } = useNavigation();
  const { sorted, change, apps, loadApps } = useCategories();
  // Its own copy: the name can be empty for a moment, and the page is still there while a deleted one slides away.
  const [draft, setDraft] = useState<CategoryData>(
    () => sorted.categories.find(category => category.id === id) ?? { id: `own-${Date.now().toString(36)}`, name: '', icon: 'folder', color: nextColor(sorted) },
  );
  /** The apps for a new one. */
  const [picked, setPicked] = useState<string[]>(first ? [first] : []);
  const [search, setSearch] = useState('');
  const [opened] = useState(sorted);
  useEffect(loadApps, [loadApps]);

  const isNew = id === undefined;
  const name = draft.name.trim();

  const edit = (next: CategoryData) => {
    setDraft(next);
    if (!isNew && next.name.trim() !== '') change(now => save(now, { ...next, name: next.name.trim() }));
  };
  /** The other category an app was in when this opened. It can only be in one, so ticking it here takes it out of there. */
  const from = (app: App) => {
    const other = categoryOf(opened, app);
    return other?.id === id ? undefined : other;
  };
  const has = (app: App) => (isNew ? picked.includes(app.id) : categoryOf(sorted, app)?.id === id);
  const toggle = (app: App) => {
    if (!isNew) change(now => put(now, [app.id], has(app) ? (from(app)?.id ?? '') : id));
    else setPicked(has(app) ? picked.filter(other => other !== app.id) : [...picked, app.id]);
  };
  const create = () => {
    change(now => put(save(now, { ...draft, name }), picked, draft.id));
    back();
  };
  const askToDelete = () =>
    Alert.alert(`Delete ${name || 'category'}?`, 'Only the category goes. Its apps stay on your phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          change(now => remove(now, draft.id));
          back();
        },
      },
    ]);

  // The ones in it come first, but only as they were on opening: a row that's tapped shouldn't jump away.
  const ordered = useMemo(() => apps && [...apps.filter(has), ...apps.filter(app => !has(app))], [apps]);
  const wanted = search.trim().toLowerCase();
  const found = useMemo(() => ordered?.filter(app => app.name.toLowerCase().includes(wanted)), [ordered, wanted]);

  return (
    <Page
      list
      title={isNew ? 'New category' : 'Edit category'}
      action={
        isNew ? (
          <View style={styles.create}>
            <Button small label="Create" disabled={name === ''} onPress={create} />
          </View>
        ) : (
          <IconButton icon="remove" label="Delete category" onPress={askToDelete} />
        )
      }
    >
      <FlatList
        data={found}
        keyExtractor={app => app.id}
        keyboardShouldPersistTaps="handled"
        // It gets out of the way of what it covers.
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <Field icon={draft.icon} label="Name" value={draft.name} limit={40} onChange={next => edit({ ...draft, name: next })} />
            <Strip
              label="Icon"
              options={categoryIcons}
              value={draft.icon}
              onChange={icon => edit({ ...draft, icon })}
              look={(icon, selected) => (selected ? { icon, background: hexOf(colors, draft.color) } : { icon, background: colors.control, ink: colors.text })}
              bleed={16}
            />
            <ColorStrip
              of={{ name: name || 'New category', picture: color => <Tile icon={draft.icon} color={color} />, apps: apps?.filter(has).map(app => app.id) ?? [] }}
              value={draft.color}
              onChange={color => color && edit({ ...draft, color })}
              bleed={16}
            />
            <Field icon="search" label="Search apps" value={search} onChange={setSearch} />
          </View>
        }
        ListEmptyComponent={
          // Before the apps are there, nothing is missing yet.
          found && <Text style={[styles.none, { color: colors.muted }]}>No app by that name.</Text>
        }
        renderItem={({ item: app }) => {
          const ticked = has(app);
          const other = (ticked ? from(app) : categoryOf(sorted, app))?.name;
          const where = ticked ? (isNew ? 'Moves from' : 'Moved from') : 'In';
          return (
            <Item
              role="checkbox"
              state={{ checked: ticked }}
              picture={<AppIcon uri={app.icon} size={40} />}
              name={app.name}
              detail={other && `${where} ${other}`}
              end={
                <View style={[styles.box, ticked ? { backgroundColor: colors.button } : { borderWidth: 2, borderColor: colors.muted }]}>
                  {ticked && <Icon name="tick" size={18} color={colors.onButton} />}
                </View>
              }
              onPress={() => toggle(app)}
            />
          );
        }}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  create: { marginRight: 8 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 8 },
  header: { gap: 12, paddingHorizontal: 4, paddingBottom: 12 },
  box: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  none: { fontFamily: fonts.medium, fontSize: 15, padding: 12 },
});
