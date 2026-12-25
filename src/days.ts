import type { Past } from '../specs/NativeOffline';

const DAY = 86_400_000;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Dates are written as 2026-12-24 and never have a time, so they're handled as if everyone was in Greenwich.
const read = (date: string) => new Date(`${date}T00:00:00Z`);
export const plus = (date: string, days: number) => new Date(read(date).getTime() + days * DAY).toISOString().slice(0, 10);
/** As the phone's clock has it. */
export function dateNow(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}
/** From Monday, which is 0. */
export const weekday = (date: string) => (read(date).getUTCDay() + 6) % 7;

const month = (date: string) => MONTHS[read(date).getUTCMonth()];
const year = (date: string) => date.slice(0, 4);
/** 24 Dec, and the year too if it isn't this one. */
export const dated = (date: string, today: string) => `${read(date).getUTCDate()} ${month(date)}${year(date) === year(today) ? '' : ` ${year(date)}`}`;

export function dayName(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === plus(today, -1)) return 'Yesterday';
  return `${WEEKDAYS[weekday(date)]} ${dated(date, today)}`;
}

/** By its Monday. */
export function weekName(first: string, today: string): string {
  const current = plus(today, -weekday(today));
  if (first === current) return 'This week';
  if (first === plus(current, -7)) return 'Last week';
  const last = plus(first, 6);
  return month(first) === month(last) ? `${read(first).getUTCDate()}–${dated(last, today)}` : `${dated(first, last)} – ${dated(last, today)}`;
}

/** Seven days from a Monday. Those that nobody knows about, or that are still to come, have no time. */
export type Week = {
  first: string;
  days: (number | undefined)[];
  /** The average of its days, without today as that isn't over. */
  usual: number;
  /** There's only today, so that's what usual is. */
  early: boolean;
};

/** The last first. */
export function weeks(past: Past[]): Week[] {
  if (past.length === 0) return [];
  const today = past.at(-1)!.date;
  const times = new Map(past.map(({ date, time }) => [date, time]));
  const found: Week[] = [];
  for (let first = plus(today, -weekday(today)); plus(first, 6) >= past[0].date; first = plus(first, -7)) {
    const dates = Array.from({ length: 7 }, (_, at) => plus(first, at));
    const days = dates.map(date => times.get(date));
    const over = dates.filter(date => date !== today && times.has(date)).map(date => times.get(date)!);
    const early = over.length === 0 && dates.includes(today);
    if (early) found.push({ first, days, usual: times.get(today)!, early });
    else if (over.length > 0) found.push({ first, days, usual: over.reduce((sum, time) => sum + time, 0) / over.length, early });
  }
  return found;
}
