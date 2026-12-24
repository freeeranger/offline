import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Offline, { type Picture } from '../specs/NativeOffline';
import { Button, Icon } from './controls';
import { between, type Hex } from './hex';
import { fonts, useColors } from './theme';
import { useFinger } from './useFinger';

const GLASS = 128;
const RIM = 10;
const ZOOM = 6;
/** From the finger to the middle of the glass, so the hand isn't over it. */
const AWAY = 104;
const MOST_APPS = 16;

type Spot = { x: number; y: number };

/** Takes a colour out of a picture: the apps' own, or a photo. */
export function Eyedropper({ apps, onPick }: { apps: string[]; onPick: (hex: Hex) => void }) {
  const colors = useColors();
  /** Null if there's none. */
  const [picture, setPicture] = useState<Picture | null>();
  const [area, setArea] = useState({ width: 0, height: 0 });
  /** On the picture, from 0 to 1 both ways. */
  const [spot, setSpot] = useState<Spot>();
  /** What's there, or empty where the picture is see-through. */
  const [under, setUnder] = useState('');
  const [held, setHeld] = useState(false);
  const [failed, setFailed] = useState(false);
  const [screen] = useState(() => Offline.hasScreenPicker());

  // Only as it opens.
  useEffect(() => {
    Offline.openApps(apps.slice(0, MOST_APPS)).then(setPicture, () => setPicture(null));
    return () => Offline.closePicture();
  }, []);

  const scale = picture ? Math.min(area.width / picture.width, area.height / picture.height) : 0;
  const shown = { width: (picture?.width ?? 0) * scale, height: (picture?.height ?? 0) * scale };
  const corner = { x: (area.width - shown.width) / 2, y: (area.height - shown.height) / 2 };
  const touch = useFinger((left, top) => {
    if (scale === 0) return;
    const next = { x: between(0, (left - corner.x) / shown.width, 1), y: between(0, (top - corner.y) / shown.height, 1) };
    const hex = Offline.colorAt(next.x, next.y);
    setSpot(next);
    setUnder(hex);
    if (hex) onPick(hex as Hex);
  }, setHeld);

  const openPhoto = () =>
    Offline.openPhoto().then(
      photo => {
        if (!photo) return;
        setPicture(photo);
        setSpot(undefined);
        setFailed(false);
      },
      () => setFailed(true),
    );
  const pickFromScreen = () => Offline.pickFromScreen().then(hex => hex && onPick(hex as Hex), () => {});

  const { x, y } = spot ?? { x: 0.5, y: 0.5 };
  const at = { x: corner.x + x * shown.width, y: corner.y + y * shown.height };
  const hint = failed ? 'That photo can’t be opened.' : picture ? 'Drag over the picture to pick a color.' : picture === null && 'Choose a photo to pick a color from.';
  return (
    <>
      <View
        {...touch}
        accessible
        accessibilityRole="image"
        accessibilityLabel="Picture to pick from"
        onLayout={({ nativeEvent }) => setArea(nativeEvent.layout)}
        style={styles.area}
      >
        {picture === null && <Icon name="picker" size={56} color={colors.muted} />}
        {picture && (
          <Image
            source={{ uri: picture.uri }}
            // Fresh at once, without fading in under the finger.
            fadeDuration={0}
            style={[styles.placed, shown, { left: corner.x, top: corner.y }]}
          />
        )}
        {spot && <View style={[styles.placed, styles.mark, { left: at.x - MARK / 2, top: at.y - MARK / 2, backgroundColor: under || undefined }]} />}
        {/* There from the start, so that it has loaded by the time it's needed. */}
        {picture && <Glass uri={picture.uri} visible={held} at={at} spot={{ x, y }} shown={shown} width={area.width} rim={under || colors.control} />}
      </View>
      <Text style={[styles.hint, { color: colors.muted, opacity: spot && !failed ? 0 : 1 }]}>{hint}</Text>
      <View style={styles.sources}>
        <Button small quiet icon="image" label="Choose photo" onPress={openPhoto} />
        {screen && <Button small quiet icon="phone" label="Use screen" onPress={pickFromScreen} />}
      </View>
    </>
  );
}

/** A magnifying glass, with the spot in its middle and the colour around it. */
function Glass({ uri, visible, at, spot, shown, width, rim }: { uri: string; visible: boolean; at: Spot; spot: Spot; shown: { width: number; height: number }; width: number; rim: string }) {
  const colors = useColors();
  // Above the finger. Where there's no room for that it goes round to the side with the most.
  const up = Math.min(AWAY, at.y - GLASS / 2 - EDGE);
  const aside = Math.sqrt(AWAY ** 2 - up ** 2) * (at.x > width / 2 ? -1 : 1);
  const middle = { x: between(GLASS / 2, at.x + aside, width - GLASS / 2), y: at.y - up };
  const inside = GLASS / 2 - RIM;
  return (
    <View style={[styles.placed, styles.glass, { left: middle.x - GLASS / 2, top: middle.y - GLASS / 2, borderColor: rim, backgroundColor: colors.card, opacity: visible ? 1 : 0 }]}>
      <Image
        source={{ uri }}
        fadeDuration={0}
        style={[
          styles.placed,
          { width: shown.width * ZOOM, height: shown.height * ZOOM, left: inside - spot.x * shown.width * ZOOM, top: inside - spot.y * shown.height * ZOOM },
        ]}
      />
      <View style={[styles.placed, styles.aim, { left: inside - AIM / 2, top: inside - AIM / 2 }]} />
    </View>
  );
}

const MARK = 24;
const AIM = 14;
/** Its own, outside the glass. */
const EDGE = 2;

const styles = StyleSheet.create({
  area: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  placed: { position: 'absolute', pointerEvents: 'none' },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, borderWidth: 3, borderColor: '#FFFFFF', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.25), 0 1px 6px rgba(0, 0, 0, 0.35)' },
  glass: {
    width: GLASS,
    height: GLASS,
    borderRadius: GLASS / 2,
    borderWidth: RIM,
    overflow: 'hidden',
    boxShadow: `0 0 0 ${EDGE}px #FFFFFF, 0 2px 14px 2px rgba(0, 0, 0, 0.45)`,
  },
  aim: { width: AIM, height: AIM, borderRadius: 4, borderWidth: 2, borderColor: '#FFFFFF', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.5)' },
  hint: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, textAlign: 'center', paddingVertical: 12 },
  sources: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
