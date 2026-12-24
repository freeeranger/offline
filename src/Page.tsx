import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './controls';
import { useNavigation } from './navigation';
import { fonts, useColors } from './theme';

/** A page opened over another: its name with a way back, over content that scrolls. */
export function Page({
  title,
  value,
  action,
  list = false,
  children,
}: {
  title: string;
  value?: string;
  /** At the end of the bar. */
  action?: ReactNode;
  /** The content is a list, which scrolls by itself. */
  list?: boolean;
  children: ReactNode;
}) {
  const { back } = useNavigation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={[styles.bar, { paddingRight: 16 }]}>
        <IconButton icon="back" label="Back" onPress={back} />
        <Text numberOfLines={1} accessibilityRole="header" style={[styles.title, styles.name, { color: colors.text }]}>
          {title}
        </Text>
        {value !== undefined && <Text style={[styles.title, { color: colors.text }]}>{value}</Text>}
        {action}
      </View>
      {list ? children : <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>{children}</ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, paddingVertical: 10 },
  title: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.6 },
  name: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 12 },
});
