import { breakdown, paint, pieces } from '../src/breakdown';
import { arrange, outline, sliceAt } from '../src/Ring';
import { settle } from '../src/given';
import { contrast, toTone, type Hex } from '../src/hex';
import { colorNames, fromIcon, inkOn, palettes } from '../src/theme';
import { categoryOf, nextColor, put, read, remove, save, tint, type Sorted } from '../src/useCategories';

jest.mock('../specs/NativeOffline', () => ({ __esModule: true, default: {} }));

const app = (id: string, time: number, kind = '') => ({ id, name: id, icon: '', kind, color: '', time });
const first: Sorted = {
  categories: [
    { id: 'social', name: 'Friends', icon: 'chat', color: 'blue' },
    { id: 'game', name: 'Fun', icon: 'game', color: 'red' },
    { id: 'video', name: 'Films', icon: 'play', color: 'mint' },
  ],
  apps: {},
  colors: {},
  goals: {},
};
/** With each app in the category called its kind. */
const names = (total: number, apps: ReturnType<typeof app>[]) => {
  const sorted = apps.reduce((all, { id, kind }) => (kind ? put(all, [id], kind) : all), first);
  const { rows, brief, rest } = breakdown({ total, apps }, one => categoryOf(sorted, one));
  // Whatever is in it, the rows add up to the whole.
  expect([...rows, ...brief].reduce((sum, { time }) => sum + time, rest)).toBe(Math.max(total, rest));
  return { rows: rows.map(row => ('category' in row ? { [row.category.name]: row.apps.map(({ id }) => id) } : row.id)), brief: brief.map(({ id }) => id), rest };
};

test('sorts categories in among the apps without one', () => {
  const apps = [app('a', 500_000), app('b', 300_000, 'social'), app('c', 250_000, 'social'), app('d', 59_999), app('e', 30_000, 'social'), app('f', 1, 'game')];
  expect(names(1_200_000, apps)).toEqual({ rows: [{ Friends: ['b', 'c', 'e'] }, 'a'], brief: ['d', 'f'], rest: 60_000 });
});

test('short ones together can be worth a row', () => {
  expect(names(100_000, [app('a', 40_000, 'game'), app('b', 30_000, 'game')])).toEqual({ rows: [{ Fun: ['a', 'b'] }], brief: [], rest: 30_000 });
});

test('two apps side by side leave nothing over, not less than nothing', () => {
  expect(breakdown({ total: 100_000, apps: [app('a', 90_000), app('b', 90_000)] }, () => undefined).rest).toBe(0);
});

test('an app is in the category it was put in', () => {
  const sorted = put(first, ['b', 'c'], 'video');
  expect(categoryOf(sorted, app('b', 1))?.id).toBe('video');
  expect(categoryOf(put(sorted, ['b'], ''), app('b', 1))).toBeUndefined();
  expect(categoryOf(sorted, app('z', 1))).toBeUndefined();
  expect(categoryOf(remove(sorted, 'video'), app('b', 1))).toBeUndefined();
});

test('keeps what was saved, and starts empty from what it cannot read', () => {
  const own = save(first, { id: 'own-1', name: 'Mine', icon: 'heart', color: 'pink' });
  expect(read(JSON.stringify(own))).toEqual(own);
  expect(save(own, { id: 'own-1', name: 'Ours', icon: 'heart', color: 'pink' }).categories.at(-1)?.name).toBe('Ours');
  expect(read('{"categories":[{"id":"x","name":"X","icon":"later"}],"apps":{}}').categories[0]).toMatchObject({ icon: 'folder', color: 'yellow' });
  for (const broken of ['', '{', 'null', '{"categories":1}', '{"categories":[]}']) expect(read(broken)).toEqual({ categories: [], apps: {}, colors: {}, goals: {} });
});

test('drops the categories 1.2 came with, but not the ones that were used', () => {
  const given = [
    { id: 'social', name: 'Social', icon: 'chat', kind: 'social' },
    { id: 'games', name: 'Games', icon: 'game', kind: 'game' },
    { id: 'video', name: 'Films', icon: 'play', kind: 'video' },
    { id: 'music', name: 'Music', icon: 'headphones', kind: 'audio' },
  ];
  const sorted = read(JSON.stringify({ categories: given, apps: { a: 'social', b: '' } }));
  expect(sorted.categories.map(({ id }) => id)).toEqual(['social', 'video', 'music']);
  const settled = settle(sorted, [app('a', 1, 'game'), app('b', 1, 'social'), app('c', 1, 'social'), app('d', 1, 'video'), app('e', 1, 'game'), app('f', 1)]);
  expect(settled.apps).toEqual({ a: 'social', b: '', c: 'social', d: 'video' });
  expect(settled.categories.some(category => 'kind' in category)).toBe(false);
});

test('what has a chosen colour gets it, and apps keep theirs while the page is open', () => {
  const chosen = { social: 'blue', work: 'yellow' } as const;
  const first = paint(['chrome', 'social', 'maps'], chosen, {});
  expect(first).toEqual({ social: 'blue', chrome: 'yellow', maps: 'violet' });
  // Another order, and a category that takes the colour of an app.
  expect(paint(['maps', 'social', 'work', 'chrome'], chosen, first)).toEqual({ work: 'yellow', social: 'blue', maps: 'violet', chrome: 'pink' });
  // Two can have the same if that's what was chosen.
  expect(paint(['a', 'b', 'c'], { a: 'red', b: 'red' }, {})).toEqual({ a: 'red', b: 'red', c: 'yellow' });
});

test('every row has a colour, and never the one beside it', () => {
  for (const count of [2, 12, 13, 25, 40]) {
    const ids = Array.from({ length: count }, (_, at) => `app ${at}`);
    const painted = paint(ids, {}, {});
    expect(new Set(Object.values(painted)).size).toBe(Math.min(count, colorNames.length));
    ids.forEach((id, at) => expect(painted[id]).not.toBe(painted[ids[(at + 1) % count]]));
    // Nothing changes as long as the rows don't.
    expect(paint(ids, {}, painted)).toEqual(painted);
  }
});

test('colours are kept, with the categories and apps that have them', () => {
  // From before there were any: they had them by order.
  const old = read('{"categories":[{"id":"x","name":"X","icon":"heart"},{"id":"y","name":"Y","icon":"heart"}],"apps":{"a":"x"}}');
  expect(old.categories.map(({ color }) => color)).toEqual(['yellow', 'blue']);
  expect(nextColor(old)).toBe('violet');
  const tinted = tint(old, 'a', 'navy');
  expect(read(JSON.stringify(tinted))).toEqual(tinted);
  expect(remove(tinted, 'x')).toMatchObject({ categories: [{ id: 'y', color: 'blue' }], colors: { a: 'navy' } });
  expect(tint(tinted, 'a').colors).toEqual({});
});

test('an icon shows on every colour', () => {
  const light = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map(at => (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
  };
  for (const color of [...Object.values(palettes.dark.slices), ...Object.values(palettes.light.slices)]) {
    const [ink, ground] = [light(inkOn(color)), light(color)];
    expect(Math.max(ink, ground) / Math.min(ink, ground)).toBeGreaterThan(3.2);
  }
});

test('finds the slice under a finger', () => {
  const slice = (id: string, time: number) => ({ id, name: id, time, color: '' });
  const arcs = arrange([slice('half', 2), slice('left', 1), slice('last', 1)]);
  expect(arcs.at(-1)!.to).toBeCloseTo(2 * Math.PI);
  expect(sliceAt(arcs, 247, 139)).toBe('half');
  expect(sliceAt(arcs, 62, 217)).toBe('left');
  expect(sliceAt(arcs, 62, 62)).toBe('last');
  expect(sliceAt(arcs, 139, 139)).toBeUndefined();
  expect(sliceAt(arcs, 0, 0)).toBeUndefined();
});

test('even the shortest has a slice to see, and together they go round once', () => {
  const slice = (id: string, time: number) => ({ id, name: id, time, color: '' });
  const arcs = arrange([slice('long', 1000), ...Array.from({ length: 30 }, (_, at) => slice(`short ${at}`, 1))]);
  for (const { from, to } of arcs) expect(to - from).toBeGreaterThan(0.03);
  expect(arcs.at(-1)!.to).toBeCloseTo(2 * Math.PI);
});

test('a slice of any size is a shape, inside the ring', () => {
  for (const size of [0.02, 0.05, 0.1, 0.5, 1, 2, Math.PI, 4, 6.2]) {
    for (const from of [0, 1.5, 4]) {
      const path = outline(from, from + size, 139);
      const numbers = path.match(/-?[\d.]+/g)!.map(Number);
      expect(path).not.toMatch(/NaN|Infinity|-/);
      for (const number of numbers) expect(number).toBeLessThanOrEqual(278);
      // The large arcs go the long way round only when it's more than half.
      expect(path.includes(' 0 1 1 ')).toBe(size > 3.3);
    }
  }
});

test('pieces too short to see are part of the rest', () => {
  const part = (id: string, time: number) => ({ id, time });
  const parts = [part('a', 60), part('b', 30), part('c', 3), part('d', 2)];
  const ids = ({ shown, rest }: { shown: { id: string }[]; rest: number }) => [shown.map(({ id }) => id).join(''), rest];
  expect(ids(pieces(parts, 100, 100, 3))).toEqual(['abc', 7]);
  expect(ids(pieces(parts, 100, 200, 4))).toEqual(['abcd', 5]);
  // The longest is always there, and side by side they can come to more than the whole.
  expect(ids(pieces(parts, 100, 3, 4))).toEqual(['a', 40]);
  expect(ids(pieces(parts, 90, 100, 1))).toEqual(['abcd', 0]);
  expect(ids(pieces([], 100, 100, 4))).toEqual(['', 100]);
});

test('an icon’s colour stands out in the dark and the light, and goes with the others', () => {
  // This one already does. A deep one gets lighter, and a pale one stronger, but both stay what they were.
  expect(contrast(fromIcon(palettes.dark, '#F0682C'), '#F0682C')).toBeLessThan(1.02);
  const hues = (color: string) => [color, fromIcon(palettes.dark, color)].map(hex => toTone(hex as Hex).hue);
  for (const color of ['#1A237E', '#7A0000', '#CFE8D5']) expect(hues(color)[1]).toBeCloseTo(hues(color)[0], 1);
  for (const mode of ['dark', 'light'] as const) {
    for (const color of ['#0000FF', '#1B0A3C', '#FFFF00', '#E8F5C8', '#25D366', '#7A0000']) {
      const shown = fromIcon(palettes[mode], color);
      expect(contrast(shown, palettes[mode].page)).toBeGreaterThanOrEqual(3);
      expect(contrast(shown, palettes[mode].card)).toBeGreaterThanOrEqual(3);
    }
  }
});
