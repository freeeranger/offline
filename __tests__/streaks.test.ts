import { plus } from '../src/days';
import { ALL, goalOn, longer, neat, readGoals, setGoal, shorter, standing, suggest, withoutGoal, type Goals } from '../src/streaks';
import { MINUTE, roundly } from '../src/time';
import { read, remove } from '../src/useCategories';

jest.mock('../specs/NativeOffline', () => ({ __esModule: true, default: {} }));

const TODAY = '2026-12-24';
/** So many minutes on each of the last days, today last. Undefined if nobody knows. */
const days = (...times: (number | undefined)[]) =>
  times.flatMap((time, at) => (time === undefined ? [] : { date: plus(TODAY, at + 1 - times.length), time: time * MINUTE }));
const hour = [{ from: TODAY, limit: 60 }];
const row = (...times: (number | undefined)[]) => {
  const { streak, best, left } = standing(hour, days(...times))!;
  return { streak, best, left };
};

test('counts the days in a row, without today', () => {
  expect(row(10, 20, 30)).toEqual({ streak: 2, best: 2, left: 30 });
  expect(row(30, 70, 30, 0)).toEqual({ streak: 1, best: 1, left: 60 });
  expect(row(1, 1, 1, 61, 1, 5)).toEqual({ streak: 1, best: 3, left: 55 });
  expect(row(90, 5)).toEqual({ streak: 0, best: 0, left: 55 });
  expect(row(5)).toEqual({ streak: 0, best: 0, left: 55 });
  expect(standing(hour, [])).toBeUndefined();
});

test('goes out as soon as today is over the goal, and not at it', () => {
  expect(row(10, 20, 60)).toEqual({ streak: 2, best: 2, left: 0 });
  expect(row(10, 20, 60.99)).toEqual({ streak: 2, best: 2, left: 0 });
  expect(row(10, 20, 61)).toEqual({ streak: 0, best: 2, left: -1 });
});

test('days nobody knows about neither count nor break it', () => {
  expect(row(10, undefined, undefined, 10, 5)).toEqual({ streak: 2, best: 2, left: 55 });
  expect(standing(hour, days(70, undefined, 10, 5))!.week.map(({ met }) => met)).toEqual([undefined, undefined, undefined, false, undefined, true, undefined]);
  expect(standing(hour, days(10, 61))!.week.at(-1)).toEqual({ date: TODAY, met: false });
});

test('every day goes by the goal it had', () => {
  const goals = [{ from: '2026-12-20', limit: 60 }, { from: '2026-12-23', limit: 30 }];
  expect(['2026-12-01', '2026-12-20', '2026-12-22', '2026-12-23', TODAY].map(date => goalOn(goals, date))).toEqual([60, 60, 60, 30, 30]);
  expect(standing(goals, days(50, 50, 20, 25))).toMatchObject({ streak: 3, limit: 30, left: 5 });
  expect(standing(goals, days(50, 50, 40, 25))).toMatchObject({ streak: 0, best: 2 });
});

test('sets, changes and removes goals', () => {
  const first = setGoal({}, ALL, 240, '2026-12-20');
  expect(first).toEqual({ all: [{ from: '2026-12-20', limit: 240 }] });
  // Trying a few on the same day leaves only the last.
  expect(setGoal(first, ALL, 180, '2026-12-20')).toEqual({ all: [{ from: '2026-12-20', limit: 180 }] });
  const second = setGoal(first, ALL, 180, TODAY);
  expect(second.all).toHaveLength(2);
  expect(setGoal(second, ALL, 240, TODAY)).toEqual(first);
  expect(setGoal(first, ALL, 240, TODAY)).toEqual(first);
  expect(withoutGoal(setGoal(first, 'own-1', 60, TODAY), ALL)).toEqual({ 'own-1': [{ from: TODAY, limit: 60 }] });
});

test('goals are saved with the categories, and go with them', () => {
  const goals: Goals = { all: [{ from: TODAY, limit: 240 }], a: [{ from: TODAY, limit: 60 }] };
  const saved = { categories: [{ id: 'a', name: 'A', icon: 'chat', color: 'blue' }], apps: {}, colors: {}, goals };
  const sorted = read(JSON.stringify(saved));
  expect(sorted.goals).toEqual(goals);
  expect(remove(sorted, 'a').goals).toEqual({ all: goals.all });
  // From before there were any, and what can't be right.
  expect(read(JSON.stringify({ ...saved, goals: undefined })).goals).toEqual({});
  expect(read('').goals).toEqual({});
  expect(readGoals({ a: [], b: 4, c: [{ from: TODAY, limit: 0 }], d: [null], e: goals.a })).toEqual({ e: goals.a });
});

test('steps are neat, both ways', () => {
  const up = [5];
  while (up.at(-1)! < 16 * 60) up.push(longer(up.at(-1)!));
  const down = [16 * 60];
  while (down.at(-1)! > 5) down.push(shorter(down.at(-1)!));
  expect(down.reverse()).toEqual(up);
  expect(up.filter(limit => limit >= 110 && limit <= 150)).toEqual([110, 115, 120, 135, 150]);
  expect([longer(960), shorter(5), neat(63), neat(203), neat(-40), neat(5000)]).toEqual([960, 5, 65, 210, 5, 960]);
  expect([240, 90, 45, 60].map(roundly)).toEqual(['4h', '1h 30m', '45m', '1h']);
});

test('suggests what at least half of the days stayed under', () => {
  expect(suggest(days(100, 40, 62, 300, 0), 60)).toBe(65);
  expect(suggest(days(200, 190, 230, 260, 240), 60)).toBe(240);
  expect(suggest(days(1, 2, 3), 60)).toBe(15);
  expect(suggest(days(100, 40), 60)).toBe(60);
});
