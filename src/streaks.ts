import type { Total } from '../specs/NativeOffline';
import { plus } from './days';
import { MINUTE } from './time';

/** What the goal for everything goes by, where others have a category. */
export const ALL = 'all';

/** At most so many minutes a day. */
export type Goal = { from: string; limit: number };
/** By category, or all. Changes are kept, so that a day goes by the goal it had. The first also goes for the days before it. */
export type Goals = Record<string, Goal[]>;

export const goalOn = (goals: Goal[], date: string) => (goals.filter(({ from }) => from <= date).at(-1) ?? goals[0]).limit;

/** From today on. */
export function setGoal(goals: Goals, id: string, limit: number, today: string): Goals {
  const before = (goals[id] ?? []).filter(({ from }) => from < today);
  return { ...goals, [id]: before.at(-1)?.limit === limit ? before : [...before, { from: today, limit }] };
}

export function withoutGoal(goals: Goals, id: string): Goals {
  const { [id]: _, ...others } = goals;
  return others;
}

/** What was saved, as far as it makes sense. */
export function readGoals(saved: unknown): Goals {
  if (typeof saved !== 'object' || saved === null) return {};
  const right = (goal: Goal) => typeof goal?.from === 'string' && goal.limit > 0;
  return Object.fromEntries(Object.entries(saved).filter(([, goals]) => Array.isArray(goals) && goals.length > 0 && goals.every(right)));
}

/** Whole minutes, as they're shown: 4h 0m is still within 4 hours. */
export const minutes = (time: number) => Math.floor(time / MINUTE);

/** How a goal is going. */
export type Standing = {
  /** Minutes: what today's goal is, and how much of that there is left. Less than nothing if it went over. */
  limit: number;
  left: number;
  /** How many days in a row it was met. Today only counts once it's over, but going over it puts the fire out at once. */
  streak: number;
  best: number;
  /** The last seven days, and whether it was met. Nobody can say yet for today, or ever for days that aren't known. */
  week: { date: string; met?: boolean }[];
};

/** From all days that are known, ending with today so far. */
export function standing(goals: Goal[], days: Total[]): Standing | undefined {
  const now = days.at(-1);
  if (!now) return undefined;
  const met = new Map<string, boolean>();
  let [streak, best] = [0, 0];
  for (const { date, time } of days) {
    const within = minutes(time) <= goalOn(goals, date);
    if (date !== now.date) {
      met.set(date, within);
      streak = within ? streak + 1 : 0;
      best = Math.max(best, streak);
    } else if (!within) {
      met.set(date, false);
      streak = 0;
    }
  }
  const limit = goalOn(goals, now.date);
  const week = Array.from({ length: 7 }, (_, at) => plus(now.date, at - 6)).map(date => ({ date, met: met.get(date) }));
  return { limit, left: limit - minutes(now.time), streak, best, week };
}

/** Goals go by 5 minutes, and long ones by a quarter of an hour. */
const step = (limit: number) => (limit < 120 ? 5 : 15);
export const LONGEST = 16 * 60;
export const neat = (limit: number) => Math.min(LONGEST, Math.max(5, Math.round(limit / step(limit)) * step(limit)));
export const shorter = (limit: number) => neat(limit - step(limit - 1));
export const longer = (limit: number) => neat(limit + step(limit));

/** For a new one: what at least half of the days stayed under, or else what was given. */
export function suggest(days: Total[], otherwise: number): number {
  const times = days.map(({ time }) => minutes(time)).filter(time => time > 0).sort((a, b) => a - b);
  if (times.length < 3) return otherwise;
  const middle = times[Math.floor((times.length - 1) / 2)];
  return Math.max(15, neat(Math.ceil(middle / step(middle)) * step(middle)));
}
