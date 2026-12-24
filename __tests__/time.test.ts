import { parts, share, spoken } from '../src/time';

const minutes = (n: number) => n * 60_000;
const text = (ms: number) => parts(ms).map(({ value, unit }) => value + unit).join(' ');

test('shows hours and minutes, without a part that has not started', () => {
  expect(text(0)).toBe('0m');
  expect(text(minutes(1) - 1)).toBe('0m');
  expect(text(minutes(59))).toBe('59m');
  expect(text(minutes(60))).toBe('1h 0m');
  expect(text(minutes(167))).toBe('2h 47m');
  expect(text(minutes(24 * 60))).toBe('24h 0m');
});

test('is read out in words', () => {
  expect(spoken(minutes(61))).toBe('1 hour 1 minute');
  expect(spoken(minutes(47))).toBe('47 minutes');
});

test('says how much of the whole it is', () => {
  expect(share(65, 167)).toBe('39%');
  expect(share(1, 1000)).toBe('<1%');
  expect(share(0, 1000)).toBe('0%');
  expect(share(0, 0)).toBe('0%');
  // Apps side by side.
  expect(share(180, 100)).toBe('100%');
});
