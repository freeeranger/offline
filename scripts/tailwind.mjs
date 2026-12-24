// Writes src/tailwind.ts from the Tailwind that's installed: `npm run colors`.
// Tailwind has its colours in OKLCH, which can go past what a phone's sRGB shows. Those are clipped, as browsers do.
import { writeFileSync } from 'node:fs';
import colors from 'tailwindcss/colors';

/** In the order they're offered: around the colour wheel, then the greys. */
const FAMILIES = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
  'slate', 'gray', 'zinc', 'neutral', 'stone', 'mauve', 'olive', 'mist', 'taupe',
];

const all = Object.keys(colors).filter(name => typeof colors[name] === 'object');
const missing = all.filter(name => !FAMILIES.includes(name));
if (missing.length > 0) throw new Error(`Tailwind has new colours, give them a place: ${missing}`);

function toHex(oklch) {
  const [, lightness, chroma, angle] = oklch.match(/^oklch\(([\d.]+)% ([\d.]+) ([\d.]+|none)\)$/);
  const L = lightness / 100;
  const hue = angle === 'none' ? 0 : (angle * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const parts = linear.map(part => {
    const light = Math.min(1, Math.max(0, part));
    return Math.round(255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055));
  });
  return `#${parts.map(part => part.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const steps = Object.keys(colors.red);
const rows = FAMILIES.map(name => `  ${name}: [${steps.map(step => `'${toHex(colors[name][step])}'`).join(', ')}],`);
writeFileSync(
  new URL('../src/tailwind.ts', import.meta.url),
  `// Made by scripts/tailwind.mjs. Don't change it here.
import type { Hex } from './hex';

/** The shades each colour has, light to dark. */
export const steps = [${steps.join(', ')}] as const;

export const tailwind: Record<string, Hex[]> = {
${rows.join('\n')}
};
`,
);
