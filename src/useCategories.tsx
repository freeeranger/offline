import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import Offline, { type App } from '../specs/NativeOffline';
import { settle, withoutGiven } from './given';
import { readGoals, withoutGoal, type Goals } from './streaks';
import { categoryIcons } from './icons';
import { colorNames, isColor, type Color, type ColorName } from './theme';

export type CategoryIcon = (typeof categoryIcons)[number];

export type Category = {
  id: string;
  name: string;
  icon: CategoryIcon;
  color: Color;
  /** Only on ones from 1.2: see given.ts. */
  kind?: string;
};

export type Sorted = {
  categories: Category[];
  /** Where apps were put by hand: app to category, or to '' for none. */
  apps: Record<string, string>;
  /** Of apps that were given one. */
  colors: Record<string, Color>;
  goals: Goals;
};

const NOTHING: Sorted = { categories: [], apps: {}, colors: {}, goals: {} };

export function read(saved: string): Sorted {
  try {
    const { categories, apps, colors, goals } = JSON.parse(saved);
    if (!Array.isArray(categories) || typeof apps !== 'object') throw new Error('Not ours');
    const sorted = withoutGiven({ categories, apps: apps ?? {}, colors: colors ?? {}, goals: readGoals(goals) });
    return {
      ...sorted,
      colors: Object.fromEntries(Object.entries(sorted.colors).filter(([, color]) => isColor(color))),
      // An icon or colour can be missing after going back to an older version. Before 1.4 there were no colours to choose:
      // they went by the order.
      categories: sorted.categories.map((category, at) => ({
        ...category,
        icon: categoryIcons.includes(category.icon) ? category.icon : 'folder',
        color: isColor(category.color) ? category.color : colorNames[at % colorNames.length],
      })),
    };
  } catch {
    return NOTHING;
  }
}

export function categoryOf({ categories, apps }: Sorted, { id, kind }: { id: string; kind: string }): Category | undefined {
  const put = apps[id];
  if (put !== undefined) return categories.find(category => category.id === put);
  return kind === '' ? undefined : categories.find(category => category.kind === kind);
}

/** The ids of the apps in it. */
export const appsIn = ({ apps }: Sorted, id: string) => Object.keys(apps).filter(app => apps[app] === id);

/** Into a category, or out of them all with ''. */
export const put = (sorted: Sorted, ids: string[], category: string): Sorted => ({
  ...sorted,
  apps: { ...sorted.apps, ...Object.fromEntries(ids.map(id => [id, category])) },
});

/** Changes the one with the same id, or adds it. */
export const save = (sorted: Sorted, category: Category): Sorted => ({
  ...sorted,
  categories: sorted.categories.some(({ id }) => id === category.id)
    ? sorted.categories.map(old => (old.id === category.id ? category : old))
    : [...sorted.categories, category],
});

/** Its apps are left without one, and its goal goes too. */
export const remove = ({ categories, apps, goals, ...rest }: Sorted, id: string): Sorted => ({
  ...rest,
  categories: categories.filter(category => category.id !== id),
  apps: Object.fromEntries(Object.entries(apps).filter(([, category]) => category !== id)),
  goals: withoutGoal(goals, id),
});

/** Gives an app a colour of its own, or takes it back. */
export function tint(sorted: Sorted, id: string, color?: Color): Sorted {
  const { [id]: _, ...colors } = sorted.colors;
  return { ...sorted, colors: color ? { ...colors, [id]: color } : colors };
}

/** For a new category: the first that the fewest have. */
export function nextColor({ categories }: Sorted): ColorName {
  const uses = (name: ColorName) => categories.filter(({ color }) => color === name).length;
  return colorNames.reduce((best, name) => (uses(name) < uses(best) ? name : best));
}

const CategoriesContext = createContext<{
  sorted: Sorted;
  change: (edit: (sorted: Sorted) => Sorted) => void;
  /** Every app on the phone, once loadApps has found them. */
  apps?: App[];
  loadApps: () => void;
  /** The colours that apps have for now: those without a chosen one, whose icon has none either. The same on every page. */
  lent: RefObject<Record<string, Color>>;
}>({ sorted: NOTHING, change() {}, loadApps() {}, lent: { current: {} } });
export const useCategories = () => useContext(CategoriesContext);

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const [sorted, setSorted] = useState(() => read(Offline.getCategories()));
  const [apps, setApps] = useState<App[]>();
  const latest = useRef(sorted);
  const lent = useRef<Record<string, Color>>({});

  const change = useCallback((edit: (sorted: Sorted) => Sorted) => {
    latest.current = edit(latest.current);
    setSorted(latest.current);
    Offline.saveCategories(JSON.stringify(latest.current));
  }, []);
  const loadApps = useCallback(() => void Offline.getApps().then(setApps, () => {}), []);

  useEffect(() => {
    if (!latest.current.categories.some(({ kind }) => kind)) return;
    Offline.getApps().then(all => change(now => settle(now, all)), () => {});
  }, [change]);

  const value = useMemo(() => ({ sorted, change, apps, loadApps, lent }), [sorted, change, apps, loadApps]);
  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}
