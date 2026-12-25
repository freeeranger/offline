export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

export type Part = { value: string; unit: string };

/** 2 h 47 m, or just the minutes in the first hour. */
export function parts(ms: number): Part[] {
  const minutes = Math.floor(ms / MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = { value: String(minutes % 60), unit: 'm' };
  return hours > 0 ? [{ value: String(hours), unit: 'h' }, rest] : [rest];
}

export const short = (ms: number) =>
  parts(ms)
    .map(({ value, unit }) => value + unit)
    .join(' ');

/** For what may have been only a moment. */
export const atLeast = (ms: number) => (ms < MINUTE ? '<1m' : short(ms));
export const spokenAtLeast = (ms: number) => (ms < MINUTE ? 'under a minute' : spoken(ms));

export function spoken(ms: number): string {
  const names: Record<string, string> = { h: 'hour', m: 'minute' };
  return parts(ms)
    .map(({ value, unit }) => `${value} ${names[unit]}${value === '1' ? '' : 's'}`)
    .join(' ');
}

/** How much of the whole it is, as 39%. */
export function share(ms: number, whole: number): string {
  const percent = whole > 0 ? Math.min(100, (100 * ms) / whole) : 0;
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`;
}

/** For a goal, in minutes: 4h, 1h 30m, 45m. */
export const roundly = (minutes: number) =>
  parts(minutes * MINUTE)
    .filter(({ value }) => value !== '0')
    .map(({ value, unit }) => value + unit)
    .join(' ');
