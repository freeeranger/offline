import { createContext, useContext } from 'react';
import { between, fromTone, luminance, parseHex, toTone, type Hex } from './hex';

const dark = {
  page: '#0C0D10',
  card: '#17191E',
  control: '#23262D',
  selected: '#3A3E48',
  text: '#FFFFFF',
  muted: '#9A9EA8',
  button: '#FFFFFF',
  onButton: '#0C0D10',
  /**
   * For what the day went to, given out in this order. Any two can be told apart, and people who are colour-blind can tell
   * any two of the first six and all neighbours, so change them as a set. Names are saved on phones: don't change those.
   */
  slices: {
    yellow: '#FFC83D',
    blue: '#5DB2F7',
    violet: '#9563ED',
    pink: '#F779BC',
    red: '#D02A3A',
    green: '#6BAC5C',
    mint: '#6EFCE0',
    orange: '#FE661B',
    navy: '#105FD9',
    olive: '#55760A',
    tan: '#C69E84',
    lilac: '#F5BEFB',
  },
  rest: '#6B6F7A',
  /** Around a colour that could be the page's own. */
  outline: 'rgba(255, 255, 255, 0.14)',
  /** Over what's behind something else. */
  shade: 'rgba(0, 0, 0, 0.6)',
};

const light: typeof dark = {
  page: '#F5F5F2',
  card: '#FFFFFF',
  control: '#ECECE8',
  selected: '#FFFFFF',
  text: '#0C0D10',
  muted: '#5F636C',
  button: '#0C0D10',
  onButton: '#FFFFFF',
  // Darker, to show on white.
  slices: {
    yellow: '#C98500',
    blue: '#1777B8',
    violet: '#B26DF6',
    pink: '#BB2D8C',
    red: '#89292E',
    green: '#307C1B',
    mint: '#2F9E90',
    orange: '#C04D15',
    navy: '#041396',
    olive: '#8FBD3F',
    tan: '#413007',
    lilac: '#60086A',
  },
  rest: '#A3A6AC',
  outline: 'rgba(0, 0, 0, 0.12)',
  shade: 'rgba(0, 0, 0, 0.3)',
};

export type Colors = typeof dark;
export type ColorName = keyof Colors['slices'];
export const colorNames = Object.keys(dark.slices) as ColorName[];
export const palettes = { dark, light };

/** One of ours, which is a little different in the dark and the light, or exactly one colour. */
export type Color = ColorName | Hex;
export const isName = (color: unknown): color is ColorName => colorNames.includes(color as ColorName);
export const isColor = (color: unknown): color is Color => isName(color) || (typeof color === 'string' && parseHex(color) === color);
/** How a colour looks now. */
export const hexOf = ({ slices }: Colors, color: Color) => (isName(color) ? slices[color] : color) as Hex;

/** An icon's own colour, about as light and strong as the others so that they go together. */
export function fromIcon({ page }: Colors, color: string): Hex {
  const { light, chroma, hue } = toTone(color as Hex);
  const [least, most] = luminance(page) < 0.5 ? [0.66, 0.84] : [0.5, 0.62];
  return fromTone({ light: between(least, light, most), chroma: between(0.11, chroma, 0.19), hue });
}

export const ColorsContext = createContext<Colors>(dark);
export const useColors = () => useContext(ColorsContext);

/** The files in android/app/src/main/assets/fonts. */
export const fonts = { medium: 'Figtree-Medium', semibold: 'Figtree-SemiBold', bold: 'Figtree-Bold' };

/** White or black, for an icon on a colour. */
export function inkOn(color: string): string {
  // White where it's clear enough, which looks better on most.
  return 1.05 / (luminance(color) + 0.05) >= 3.4 ? '#FFFFFF' : '#0C0D10';
}
