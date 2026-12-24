// 1.2 came with categories that filled themselves. Take this file out, and everything called kind, once no phone has 1.2.
import type { App } from '../specs/NativeOffline';
import type { Sorted } from './useCategories';

/** Their names and icons, by id. */
const GIVEN: Record<string, string> = {
  social: 'Social chat',
  games: 'Games game',
  video: 'Video play',
  music: 'Music music',
  photos: 'Photos image',
  news: 'News news',
  travel: 'Travel map',
  productivity: 'Productivity work',
};

/** Leaves out the ones nobody changed or put an app in. */
export function withoutGiven({ categories, apps, ...rest }: Sorted): Sorted {
  const used = new Set(Object.values(apps));
  return { ...rest, categories: categories.filter(({ id, name, icon }) => used.has(id) || GIVEN[id] !== `${name} ${icon}`), apps };
}

/** The others keep the apps they had, as if they'd been put there by hand, and stop filling themselves. */
export function settle({ categories, apps, ...rest }: Sorted, all: App[]): Sorted {
  const settled = { ...apps };
  for (const { id, kind } of all) {
    const category = kind && categories.find(one => one.kind === kind);
    if (category) settled[id] ??= category.id;
  }
  return { ...rest, categories: categories.map(({ kind, ...category }) => category), apps: settled };
}
