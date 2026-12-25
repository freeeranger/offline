import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Offline from '../specs/NativeOffline';
import { Button, Icon, Segments, type IconName } from './controls';
import { useNavigation } from './navigation';
import { Page } from './Page';
import { fonts, useColors } from './theme';

/** Take Stable out of here once a stable version has been published. */
const NOT_YET = ['Stable'];

export function Settings({ theme, onTheme }: { theme: string; onTheme: (theme: string) => void }) {
  const colors = useColors();
  const { open } = useNavigation();
  const [updates, setUpdates] = useState(() => Offline.getUpdates());

  useEffect(() => {
    const subscription = Offline.onUpdatesChange(setUpdates);
    return () => subscription.remove();
  }, []);

  return (
    <Page title="Settings">
      <Link icon="goals" title="Goals" onPress={() => open({ name: 'goals' })} />
      <Link icon="categories" title="Categories" onPress={() => open({ name: 'categories' })} />
      <Card icon="theme" title="Theme">
        <Segments label="Theme" options={{ System: 'phone', Light: 'light', Dark: 'dark' }} value={theme} onChange={onTheme} />
      </Card>
      {updates.on && (
        <>
          <Card icon="updates" title="Updates">
            <Segments
              label="Updates"
              options={{ Off: 'off', Ask: 'ask', Auto: 'auto' }}
              value={updates.mode}
              onChange={mode => Offline.setUpdateMode(mode)}
            />
          </Card>
          <Card icon="channel" title="Channel">
            <Segments
              label="Channel"
              options={{ Stable: 'stable', Nightly: 'nightly' }}
              value={updates.channel}
              unavailable={NOT_YET}
              onChange={channel => Offline.setUpdateChannel(channel)}
            />
          </Card>
          <View style={[styles.card, styles.version, { backgroundColor: colors.card }]}>
            <Icon name="version" size={22} color={colors.text} />
            <View style={styles.versionText}>
              <Text style={[styles.heading, { color: colors.text }]}>{updates.version}</Text>
              {updates.status !== '' && (
                <Text accessibilityLiveRegion="polite" style={[styles.status, { color: colors.muted }]}>
                  {updates.status}
                </Text>
              )}
            </View>
            {updates.ready ? (
              <Button small icon="update" label="Update" onPress={() => Offline.installUpdate()} />
            ) : (
              <Button small quiet icon="check" label="Check" disabled={updates.busy} onPress={() => Offline.checkForUpdate()} />
            )}
          </View>
        </>
      )}
    </Page>
  );
}

/** To a page of its own. */
function Link({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.link, { backgroundColor: pressed ? colors.control : colors.card }]}
    >
      <Icon name={icon} size={22} color={colors.text} />
      <Text style={[styles.heading, styles.linkText, { color: colors.text }]}>{title}</Text>
      <Icon name="more" size={20} color={colors.muted} />
    </Pressable>
  );
}

function Card({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.top}>
        <Icon name={icon} size={22} color={colors.text} />
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  heading: { fontFamily: fonts.semibold, fontSize: 17 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 20 },
  linkText: { flex: 1 },
  version: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 20 },
  versionText: { flex: 1, gap: 2 },
  status: { fontFamily: fonts.medium, fontSize: 14 },
});
