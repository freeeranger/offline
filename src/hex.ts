/** '#RRGGBB', in capitals. */
export type Hex = `#${string}`;

/** Hue goes round from 0 to 360, the others from 0 to 1. */
export type Hsv = { hue: number; saturation: number; value: number };

/** With or without the #, and short ones like F80 too. */
export function parseHex(text: string): Hex | undefined {
  const digits = text.trim().replace(/^#/, '').toUpperCase();
  if (!/^([\dA-F]{3}|[\dA-F]{6})$/.test(digits)) return undefined;
  return `#${digits.length === 3 ? digits.replace(/./g, '$&$&') : digits}`;
}

const parts = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);

/** Greys have no hue of their own: they get the one given. */
export function toHsv(hex: Hex, hue = 0): Hsv {
  const [red, green, blue] = parts(hex);
  const value = Math.max(red, green, blue);
  const range = value - Math.min(red, green, blue);
  if (range === 0) return { hue, saturation: 0, value };
  const sixth = value === red ? ((green - blue) / range + 6) % 6 : value === green ? (blue - red) / range + 2 : (red - green) / range + 4;
  return { hue: sixth * 60, saturation: range / value, value };
}

export function fromHsv({ hue, saturation, value }: Hsv): Hex {
  const part = (offset: number) => {
    const at = (offset + hue / 60) % 6;
    const light = value * (1 - saturation * Math.max(0, Math.min(at, 4 - at, 1)));
    return Math.round(255 * light).toString(16).padStart(2, '0');
  };
  return `#${[5, 3, 1].map(part).join('').toUpperCase()}`;
}

/** How light it looks, 0 to 1. */
export function luminance(hex: string): number {
  const [red, green, blue] = parts(hex).map(part => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Between two colours, from 1 (the same) to 21 (black and white). */
export function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** Lightness from 0 to 1, how colourful from 0 to about 0.3, and hue in radians: as eyes have it, in OKLab. */
export type Tone = { light: number; chroma: number; hue: number };

export function toTone(hex: Hex): Tone {
  const [red, green, blue] = parts(hex).map(part => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, chroma: Math.hypot(a, b), hue: Math.atan2(b, a) };
}

/** The nearest a screen can show, which may be less colourful. */
export function fromTone({ light, chroma, hue }: Tone): Hex {
  const [a, b] = [chroma * Math.cos(hue), chroma * Math.sin(hue)];
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (chroma > 0.002 && linear.some(part => part < -0.001 || part > 1.001)) return fromTone({ light, chroma: chroma * 0.97, hue });
  const digits = linear.map(part => {
    const clipped = between(0, part, 1);
    return Math.round(255 * (clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
  });
  return `#${digits.join('').toUpperCase()}`;
}

export const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));
