import { dayName, plus, weekday, weekName, weeks } from '../src/days';

test('names days and weeks', () => {
  expect(plus('2026-12-31', 1)).toBe('2027-01-01');
  expect(plus('2027-03-01', -1)).toBe('2027-02-28');
  expect(weekday('2026-12-24')).toBe(3);
  expect(['2026-12-24', '2026-12-23', '2026-12-22', '2025-12-24'].map(date => dayName(date, '2026-12-24'))).toEqual(['Today', 'Yesterday', 'Tuesday 22 Dec', 'Wednesday 24 Dec 2025']);
  const names = ['2026-12-28', '2026-12-21', '2026-12-14', '2026-11-30', '2025-12-29', '2025-12-01'].map(first => weekName(first, '2026-12-31'));
  expect(names).toEqual(['This week', 'Last week', '14–20 Dec', '30 Nov – 6 Dec', '29 Dec 2025 – 4 Jan', '1–7 Dec 2025']);
  // On a Sunday and the Monday after.
  expect(weekName('2026-12-21', '2026-12-27')).toBe('This week');
  expect(weekName('2026-12-21', '2026-12-28')).toBe('Last week');
});

test('puts days in weeks, the last first', () => {
  const past = [['2026-12-05', 10], ['2026-12-06', 20], ['2026-12-21', 30], ['2026-12-23', 50], ['2026-12-24', 1]].map(([date, time]) => ({ date: date as string, time: time as number, apps: [] }));
  expect(weeks(past)).toEqual([
    { first: '2026-12-21', days: [30, undefined, 50, 1, undefined, undefined, undefined], usual: 40, early: false },
    // Nothing is known about the two in between.
    { first: '2026-11-30', days: [undefined, undefined, undefined, undefined, undefined, 10, 20], usual: 15, early: false },
  ]);
  expect(weeks([])).toEqual([]);
  // On a Monday there's only today.
  expect(weeks([{ date: '2026-12-20', time: 60, apps: [] }, { date: '2026-12-21', time: 5, apps: [] }]).map(({ usual, early }) => [usual, early])).toEqual([[5, true], [60, false]]);
  // It doesn't have to begin on a Monday to begin.
  expect(weeks([{ date: '2026-12-20', time: 60, apps: [] }]).map(({ first }) => first)).toEqual(['2026-12-14']);
});
