import { contrast, fromHsv, fromTone, parseHex, toHsv, toTone } from '../src/hex';
import { tailwind } from '../src/tailwind';
import { isColor } from '../src/theme';

test('reads hex the ways people write it', () => {
  expect(parseHex('#00bcff')).toBe('#00BCFF');
  expect(parseHex(' 00BCFF ')).toBe('#00BCFF');
  expect(parseHex('f80')).toBe('#FF8800');
  for (const wrong of ['', '#', 'f8', 'f800', 'ff880', '#ff880000', 'blue', '#gggggg']) expect(parseHex(wrong)).toBeUndefined();
});

test('every colour survives the picker', () => {
  const all = Object.values(tailwind).flat();
  expect(all).toHaveLength(26 * 11);
  for (const hex of [...all, '#000000', '#FFFFFF', '#010203', '#FF0001'] as const) {
    expect(isColor(hex)).toBe(true);
    expect(fromHsv(toHsv(hex))).toBe(hex);
    // And being taken apart in light and hue.
    expect(contrast(fromTone(toTone(hex)), hex)).toBeLessThan(1.02);
  }
  expect(fromHsv({ hue: 360, saturation: 1, value: 1 })).toBe('#FF0000');
});

test('has the colours Tailwind gives in hex', () => {
  expect(tailwind.red[5]).toBe('#FB2C36');
  expect(tailwind.sky[4]).toBe('#00BCFF');
  expect(tailwind.neutral[9]).toBe('#171717');
});

test('greys keep the hue they are given', () => {
  expect(toHsv('#808080', 200)).toMatchObject({ hue: 200, saturation: 0 });
  expect(toHsv('#00FF00', 200)).toEqual({ hue: 120, saturation: 1, value: 1 });
});

test('contrast', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(contrast('#FFFFFF', '#FFFFFF')).toBe(1);
});
