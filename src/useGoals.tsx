import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import Offline, { type Total } from '../specs/NativeOffline';
import { ALL, standing, type Standing } from './streaks';
import { appsIn, useCategories, type Category, type Sorted } from './useCategories';
import { useKeptFresh } from './useKeptFresh';

/** What a goal is for: all apps, or the ones in a category. */
export const appsOf = (sorted: Sorted, id: string) => (id === ALL ? null : appsIn(sorted, id));

const GoalsContext = createContext<Record<string, Standing | undefined>>({});
/** How every goal is going, by category or all. The ones that aren't known yet are missing. */
export const useGoals = () => useContext(GoalsContext);

export function GoalsProvider({ children }: { children: ReactNode }) {
  const { sorted } = useCategories();
  const [totals, setTotals] = useState<Record<string, Total[]>>({});
  const { goals } = sorted;

  const asked = JSON.stringify(Object.keys(goals).map(id => [id, appsOf(sorted, id)]));
  useKeptFresh(
    useCallback(() => {
      const wanted: [string, string[] | null][] = JSON.parse(asked);
      if (wanted.length === 0 || !Offline.hasUsageAccess()) return;
      Promise.all(wanted.map(async ([id, apps]) => [id, await Offline.getTotals(apps)] as const)).then(found => setTotals(Object.fromEntries(found)), () => {});
    }, [asked]),
  );

  const standings = useMemo(() => Object.fromEntries(Object.entries(goals).map(([id, all]) => [id, totals[id] && standing(all, totals[id])])), [goals, totals]);
  return <GoalsContext.Provider value={standings}>{children}</GoalsContext.Provider>;
}

/** The fire that stands for all of them: the one for everything, or else the category that's been going for longest. */
export function useMainGoal(): { standing: Standing; category?: Category } | undefined {
  const { sorted } = useCategories();
  const standings = useGoals();
  if (sorted.goals[ALL]) return standings[ALL] && { standing: standings[ALL] };
  return sorted.categories.reduce<{ standing: Standing; category: Category } | undefined>((best, category) => {
    const own = standings[category.id];
    return own && (!best || own.streak > best.standing.streak) ? { standing: own, category } : best;
  }, undefined);
}
