import type { App, AppTime, Day } from '../specs/NativeOffline';
import type { IconName } from './controls';
import { colorNames, fromIcon, hexOf, isName, useColors, type Color, type ColorName } from './theme';
import { MINUTE } from './time';
import { categoryOf, useCategories, type Category } from './useCategories';

export type Group = { category: Category; apps: AppTime[]; time: number };

/** One of the things a day went to. Not a name of its own: a category and an app can both be called Music. */
export type Slice = { id: string; name: string; time: number; color: string; icon?: IconName };

export const keyOf = (row: Group | AppTime) => ('category' in row ? row.category.id : row.id);

/**
 * What gets a row: categories, and apps without one, that came to a minute or more. Then the apps that didn't, and the time
 * that wasn't in any app.
 */
export function breakdown({ total, apps }: Pick<Day, 'total' | 'apps'>, find: (app: App) => Category | undefined): { rows: (Group | AppTime)[]; brief: AppTime[]; rest: number } {
  const groups = new Map<string, Group>();
  const loose: AppTime[] = [];
  for (const app of apps) {
    const category = find(app);
    if (!category) {
      loose.push(app);
      continue;
    }
    const group = groups.get(category.id) ?? { category, apps: [], time: 0 };
    group.apps.push(app);
    group.time += app.time;
    groups.set(category.id, group);
  }
  const all = [...groups.values(), ...loose];
  const rows = all.filter(({ time }) => time >= MINUTE).sort((a, b) => b.time - a.time);
  const shown = new Set(rows.flatMap(row => ('category' in row ? row.apps : row)));
  const brief = apps.filter(app => !shown.has(app));
  // Two apps side by side both count, but only once in the total, so together they can come to more.
  const rest = Math.max(0, total - [...rows, ...brief].reduce((sum, { time }) => sum + time, 0));
  return { rows, brief, rest };
}

/** The rows of a day, and which colour each has. Today is what the others go by. */
export function useBreakdown() {
  const { sorted } = useCategories();
  const colorsOf = useColorsOf();
  return (day: Day, today: boolean) => {
    const { rows, ...others } = breakdown(day, app => categoryOf(sorted, app));
    const painted = colorsOf(rows.map(keyOf), day.apps, today);
    const slices = rows.map((row): Slice => {
      const [id, time] = [keyOf(row), row.time];
      return 'category' in row ? { id, time, color: painted[id], name: row.category.name, icon: row.category.icon } : { id, time, color: painted[id], name: row.name };
    });
    return { rows, ...others, slices };
  };
}

/** Finds the colour of categories and apps, by id. With keep, the ones that nobody chose stay the same from then on. */
export function useColorsOf() {
  const colors = useColors();
  const { sorted, lent } = useCategories();
  return (ids: string[], apps: App[], keep = false): Record<string, string> => {
    const chosen: Record<string, Color> = {
      ...Object.fromEntries(apps.flatMap(({ id, color }) => (color ? [[id, fromIcon(colors, color)]] : []))),
      ...sorted.colors,
      ...Object.fromEntries(sorted.categories.map(({ id, color }) => [id, color])),
    };
    const painted = paint(ids, chosen, lent.current);
    if (keep) lent.current = { ...lent.current, ...Object.fromEntries(Object.entries(painted).filter(([id]) => !(id in chosen))) };
    return Object.fromEntries(Object.entries(painted).map(([id, color]) => [id, hexOf(colors, color)]));
  };
}

/**
 * Which colour each row has. Categories have a chosen one, and apps that or their icon's. Black and white ones keep what they
 * had before, and new ones take what's free. With more rows than colours some are used again, away from each other.
 */
export function paint(ids: string[], chosen: Record<string, Color>, before: Record<string, Color>): Record<string, Color> {
  const used = Object.fromEntries(colorNames.map(name => [name, 0])) as Record<ColorName, number>;
  const painted: Record<string, Color> = {};
  const take = (id: string, color: Color) => {
    painted[id] = color;
    if (isName(color)) used[color]++;
  };
  const left = () => ids.filter(id => !(id in painted));
  for (const id of ids) if (id in chosen) take(id, chosen[id]);
  for (const id of left()) {
    const old = before[id];
    if (isName(old) && used[old] === Math.min(...Object.values(used))) take(id, old);
  }
  for (const id of left()) {
    const at = ids.indexOf(id);
    const beside = [ids.at(at - 1)!, ids[(at + 1) % ids.length]].map(other => painted[other]);
    const uses = (name: ColorName) => used[name] + (beside.includes(name) ? ids.length : 0);
    take(id, colorNames.reduce((best, name) => (uses(name) < uses(best) ? name : best)));
  }
  return painted;
}

/**
 * The parts of a whole along a line, in the order given. The ones that would be too short to see are left out: what they and
 * everything else came to is the rest. There's always at least one.
 */
export function pieces<Part extends { time: number }>(parts: Part[], whole: number, length: number, least: number): { shown: Part[]; rest: number } {
  const sum = (all: Part[]) => all.reduce((so, { time }) => so + time, 0);
  const all = Math.max(whole, sum(parts));
  const longest = parts.reduce<Part | undefined>((best, part) => (best && best.time >= part.time ? best : part), undefined);
  const shown = parts.filter(part => part === longest || (length * part.time) / all >= least);
  return { shown, rest: all - sum(shown) };
}
