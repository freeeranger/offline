// Draws the app's icons from Hugeicons (the free Stroke Rounded set, MIT): `npm run icons`.
// Add a line here, run it, and use it as icons.<name>. White, as the app tints them. Needs rsvg-convert.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import * as hugeicons from '@hugeicons/core-free-icons';

const ICONS = {
  back: 'ArrowLeft01',
  more: 'ArrowRight01',
  settings: 'Settings01',
  theme: 'PaintBoard',
  phone: 'SmartPhone01',
  light: 'Sun03',
  dark: 'Moon02',
  updates: 'SystemUpdate01',
  off: 'CancelCircle',
  ask: 'MessageQuestion',
  auto: 'Flash',
  channel: 'GitBranch',
  stable: 'CheckmarkBadge01',
  nightly: 'TestTube01',
  version: 'InformationCircle',
  check: 'Refresh',
  update: 'Download01',
  open: 'ArrowDown01',
  categories: 'FolderEdit',
  add: 'Add01',
  remove: 'Delete02',
  search: 'Search01',
  tick: 'Tick02',
  none: 'CancelCircle',
  brief: 'Timer02',
  palette: 'Palette',
  grid: 'Grid3x3',
  picker: 'ColorPicker',
  hex: 'Hashtag',
  custom: 'SlidersHorizontal',
  history: 'History',
  all: 'GridView',
  up: 'ArrowUp02',
  down: 'ArrowDown02',
  goals: 'Fire',
  less: 'MinusSign',
};
/** The ones a category can have, in the order they're offered. Names are saved on phones: add to them, don't change them. */
const CATEGORY_ICONS = {
  folder: 'Folder01',
  chat: 'BubbleChat',
  people: 'UserGroup',
  game: 'GameController03',
  play: 'PlayCircle',
  tv: 'Tv01',
  music: 'MusicNote01',
  headphones: 'Headphones',
  image: 'Image01',
  camera: 'Camera01',
  news: 'News01',
  book: 'BookOpen01',
  map: 'Maps',
  car: 'Car01',
  plane: 'Airplane01',
  work: 'Briefcase01',
  school: 'GraduationScroll',
  mail: 'Mail01',
  globe: 'Globe02',
  code: 'Code',
  shopping: 'ShoppingBag01',
  wallet: 'Wallet01',
  food: 'Restaurant01',
  coffee: 'Coffee01',
  exercise: 'Dumbbell01',
  football: 'Football',
  heart: 'Favourite',
  star: 'Star',
  fire: 'Fire',
  leaf: 'Leaf01',
  art: 'PaintBrush01',
  tools: 'Tools',
  home: 'Home01',
  baby: 'Baby01',
};
const SIZE = 24;
const DENSITIES = { '': 1, '@1.5x': 1.5, '@2x': 2, '@3x': 3, '@4x': 4 };

const root = new URL('..', import.meta.url);
const folder = new URL('assets/icons/', root);
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const attribute = name => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
for (const [name, icon] of Object.entries({ ...ICONS, ...CATEGORY_ICONS })) {
  const shapes = hugeicons[`${icon}Icon`];
  if (!shapes) throw new Error(`Hugeicons has no ${icon}`);
  const drawn = shapes.map(([tag, { key, ...attributes }]) => {
    const all = Object.entries(attributes).map(([k, value]) => `${attribute(k)}="${value}"`);
    return `<${tag} ${all.join(' ')}/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">${drawn.join('')}</svg>`;
  for (const [suffix, density] of Object.entries(DENSITIES)) {
    const size = String(SIZE * density);
    const png = execFileSync('rsvg-convert', ['-w', size, '-h', size], { input: svg.replaceAll('currentColor', '#fff') });
    writeFileSync(new URL(`${name}${suffix}.png`, folder), png);
  }
}

const lines = Object.keys({ ...ICONS, ...CATEGORY_ICONS }).map(name => `  ${name}: require('../assets/icons/${name}.png') as ImageSourcePropType,`);
writeFileSync(
  new URL('src/icons.ts', root),
  `// Made by scripts/icons.mjs: change it there.\nimport type { ImageSourcePropType } from 'react-native';\n\nexport const icons = {\n${lines.join('\n')}\n};\n\nexport const categoryIcons = ${JSON.stringify(Object.keys(CATEGORY_ICONS), null, 2).replaceAll('"', "'").replace("'\n]", "',\n]")} as const;\n`,
);
