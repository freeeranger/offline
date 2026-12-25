import { Alert, Animated } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import Offline, { type Back, type Updates } from '../specs/NativeOffline';
import App from '../src/App';
import { dateNow, plus } from '../src/days';
import { fromIcon, palettes } from '../src/theme';

jest.mock('../specs/NativeOffline', () => ({
  __esModule: true,
  default: {
    getTheme: jest.fn(() => 'Dark'),
    setTheme: jest.fn(),
    hasUsageAccess: jest.fn(() => true),
    openUsageAccess: jest.fn(),
    openAppInfo: jest.fn(),
    getScreenTimeToday: jest.fn(async () => 167 * 60_000),
    getDays: jest.fn(),
    getHistory: jest.fn(),
    getTotals: jest.fn(),
    getApps: jest.fn(),
    getCategories: jest.fn(),
    saveCategories: jest.fn(),
    openApps: jest.fn(async () => null),
    openPhoto: jest.fn(async () => null),
    closePicture: jest.fn(),
    colorAt: jest.fn(() => ''),
    hasScreenPicker: jest.fn(() => false),
    pickFromScreen: jest.fn(async () => null),
    takeBack: jest.fn(),
    onBack: jest.fn(),
    getUpdates: jest.fn(),
    setUpdateMode: jest.fn(),
    setUpdateChannel: jest.fn(),
    checkForUpdate: jest.fn(),
    installUpdate: jest.fn(),
    onUpdatesChange: jest.fn(),
  },
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const native = jest.mocked(Offline);
const updates: Updates = { on: true, version: '1.0-nightly.1', mode: 'Auto', channel: 'Nightly', status: 'Up to date', busy: false, ready: false };
const day = {
  total: 167 * 60_000,
  home: 12 * 60_000,
  lock: 20_000,
  apps: [
    { id: 'a', name: 'Chat', icon: 'file:///a.png', kind: 'social', color: '', time: 90 * 60_000 },
    { id: 'b', name: 'Maps', icon: 'file:///b.png', kind: '', color: '', time: 60_000 },
    { id: 'c', name: 'Clock', icon: 'file:///c.png', kind: '', color: '', time: 20_000 },
    { id: 'd', name: 'Photo', icon: 'file:///d.png', kind: 'social', color: '', time: 10_000 },
  ],
};
const own = {
  categories: [
    { id: 'own-1', name: 'Social', icon: 'chat', color: 'yellow' },
    { id: 'own-2', name: 'Travel', icon: 'map', color: 'blue' },
  ],
  apps: { a: 'own-1', d: 'own-1' },
  colors: {},
};
let tell: (updates: Updates) => void;
let gesture: (back: Back) => void;
let app: ReactTestRenderer;

beforeEach(() => {
  jest.useFakeTimers();
  native.getUpdates.mockReturnValue(updates);
  (native.onUpdatesChange as jest.Mock).mockImplementation(listener => {
    tell = listener;
    return { remove() {} };
  });
  (native.onBack as jest.Mock).mockImplementation(listener => {
    gesture = listener;
    return { remove() {} };
  });
  native.getCategories.mockReturnValue(JSON.stringify(own));
  native.getDays.mockResolvedValue(day);
  native.openApps.mockResolvedValue(null);
  native.colorAt.mockReturnValue('');
  native.hasScreenPicker.mockReturnValue(false);
  native.getApps.mockResolvedValue(day.apps.map(({ time, ...rest }) => rest));
});

afterEach(() => {
  act(() => app.unmount());
  jest.clearAllMocks();
});

const start = () => act(async () => { app = renderer.create(<App />); });
const words = () => JSON.stringify(app.toJSON());
/** On the topmost page that has it. */
const pressable = (is: (props: Record<string, any>) => boolean) =>
  app.root.findAll((node: ReactTestInstance) => typeof node.props.onPress === 'function' && is(node.props)).at(-1)!;
const press = (node: ReactTestInstance) => act(async () => node.props.onPress());
const choice = (name: string) =>
  app.root.findAll(node => node.props.accessibilityRole === 'radio' && node.findAll(inner => inner.props.children === name).length > 0)[0];
const openSettings = () => press(pressable(props => props.accessibilityLabel === 'Settings' || props.label === 'Settings'));

test('shows the time and keeps it current', async () => {
  await start();
  expect(app.root.findAll(node => node.props.accessibilityLabel === '2 hours 47 minutes of screen time today').length).toBeGreaterThan(0);
  native.getScreenTimeToday.mockResolvedValue(168 * 60_000);
  await act(async () => jest.advanceTimersByTime(15_000));
  expect(app.root.findAll(node => node.props.accessibilityLabel === '2 hours 48 minutes of screen time today').length).toBeGreaterThan(0);
});

test('asks for access when it has none', async () => {
  native.hasUsageAccess.mockReturnValueOnce(false).mockReturnValueOnce(false);
  await start();
  expect(native.getScreenTimeToday).not.toHaveBeenCalled();
  await press(pressable(props => props.label === 'Open usage access'));
  expect(native.openUsageAccess).toHaveBeenCalled();
});

const openDay = () => press(pressable(props => props.accessibilityHint === 'Shows which apps'));
/** The one that's called this, or whose name starts with it. */
const named = (label: string) => pressable(({ accessibilityLabel }) => accessibilityLabel === label || accessibilityLabel?.startsWith(`${label},`));
const openCategories = () => press(pressable(props => props.accessibilityRole === 'button' && [props.children].flat().some(child => child?.props?.children === 'Categories')));
const slide = () => act(async () => jest.advanceTimersByTime(1000));
const saved = () => JSON.parse(native.saveCategories.mock.lastCall![0]);

test('opens the day from the number, in categories that unfold', async () => {
  await start();
  await openDay();
  const labels = () => app.root.findAll(node => node.type === ('View' as any)).map(node => node.props.accessibilityLabel).filter(Boolean);
  expect(labels()).toEqual(expect.arrayContaining(['Social, 1 hour 30 minutes, 54%', 'Maps, 1 minute, <1%']));
  expect(labels()).toContain('Apps under 1m, under a minute, <1%');
  expect(words()).toContain('Parts of Android');
  expect(words()).toContain('home screen 12m');
  expect(words()).not.toContain('lock screen');
  expect(words()).not.toContain('"Chat"');
  expect(words()).not.toContain('Clock');

  await press(named('Apps under 1m'));
  expect(labels()).toContain('Clock, under a minute, <1%');
  await press(named('Social'));
  expect(labels()).toEqual(expect.arrayContaining(['Chat, 1 hour 30 minutes, 54%', 'Photo, under a minute, <1%']));
});

test('shows the day as a ring, and a slice in the middle when tapped', async () => {
  await start();
  await openDay();
  const ring = () => app.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityRole === 'image').at(-1)!;
  const middle = () => ring().findAll(node => node.type === ('Text' as any)).map(node => node.props.children ?? '');
  const tap = (locationX: number, locationY: number) => act(async () => ring().props.onPress({ nativeEvent: { locationX, locationY } }));
  const total = middle()[1];
  expect(middle()).toEqual(['', total, '']);
  await tap(247, 139);
  expect(middle()).toEqual(['Social', '1h 30m', '54%']);
  await tap(139, 139);
  expect(middle()).toEqual(['', total, '']);
});

test('puts an app in a category from the day', async () => {
  await start();
  await openDay();
  await press(named('Maps'));
  await press(pressable(props => props.name === 'Travel'));
  expect(saved().apps).toEqual({ ...own.apps, b: 'own-2' });
  await slide();
  expect(words()).not.toContain('New category');
  expect(named('Travel')).toBeDefined();
});

test('changes the colour of an app and of a category', async () => {
  await start();
  await openDay();
  const has = (color: string) => words().includes(`"backgroundColor":"${color}"`) || words().includes(`"stroke":"${color}"`);
  // Maps has the first that's free, next to Social in yellow.
  await press(named('Maps'));
  await press(named('navy'));
  expect(saved().colors).toEqual({ b: 'navy' });
  expect(named('navy').props.accessibilityState).toEqual({ checked: true });
  await press(named('automatic'));
  expect(saved().colors).toEqual({});
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(has(palettes.dark.slices.mint)).toBe(false);
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  await openSettings();
  await openCategories();
  await press(named('Social'));
  await press(named('mint'));
  expect(saved().categories[0].color).toBe('mint');
  await act(async () => { gesture({ phase: 'Commit', progress: 1 }); });
  await slide();
  expect(has(palettes.dark.slices.mint)).toBe(true);
});

const field = (label: string) => app.root.findAll(node => node.props.label === label)[0];
const done = () => pressable(props => props.label === 'Done');
/** What's said about the colour that's chosen for Maps, but not given yet. */
const preview = () => app.root.findAll(node => node.type === ('View' as any) && node.props.accessible && node.props.accessibilityLabel?.startsWith('Maps, ')).at(-1)!.props.accessibilityLabel;

test('gives a category one of the Tailwind colours', async () => {
  await start();
  await openSettings();
  await openCategories();
  await press(named('Social'));
  expect(named('more colors').props.accessibilityState).toEqual({ checked: false });
  await press(named('more colors'));
  await press(named('sky-400'));
  expect(named('sky-400').props.accessibilityState).toEqual({ checked: true });
  // Only once it's done.
  expect(native.saveCategories).not.toHaveBeenCalled();
  await press(done());
  expect(saved().categories[0].color).toBe('#00BCFF');
  await slide();
  expect(named('sky-400')).toBeUndefined();
  expect(named('more colors').props.accessibilityState).toEqual({ checked: true });
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(words()).toContain('"backgroundColor":"#00BCFF"');
});

test('gives an app any colour by hex, and shows it in the day', async () => {
  await start();
  await openDay();
  await press(named('Maps'));
  await press(named('more colors'));
  expect(done().props.disabled).toBe(true);
  await press(choice('Custom'));
  await act(async () => field('Hex').props.onChange('#12ab'));
  expect(done().props.disabled).toBe(true);
  await act(async () => field('Hex').props.onChange('#12ab90'));
  expect(preview()).toBe('Maps, #12AB90');
  await press(done());
  expect(saved().colors).toEqual({ b: '#12AB90' });
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(words()).toContain('"backgroundColor":"#12AB90"');
  // As the ring has it.
  expect(words()).toContain(`"payload":${0xff12ab90}`);
});

/** A finger down on the picture, which is 300 by 400. */
const touchPicture = (locationX: number, locationY: number) => act(async () => {
  const touch = { touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: 0, currentPageY: 0, currentTimeStamp: 0, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 };
  const touchHistory = { numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 0, touchBank: [touch] };
  app.root.findAll(node => node.props.accessibilityLabel === 'Picture to pick from')[0].props.onResponderGrant({ nativeEvent: { locationX, locationY }, touchHistory });
});
const openEyedropper = async () => {
  await press(choice('Eyedropper'));
  await act(async () => app.root.findAll(node => node.props.accessibilityLabel === 'Picture to pick from')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 400 } } }));
};

test('takes a colour out of the pictures of the apps', async () => {
  native.openApps.mockResolvedValue({ uri: 'file:///apps', width: 600, height: 600 });
  await start();
  await openSettings();
  await openCategories();
  await press(named('Social'));
  await press(named('more colors'));
  await openEyedropper();
  expect(native.openApps).toHaveBeenLastCalledWith(['a', 'd']);
  // Without a finger on it, nothing is picked.
  expect(native.colorAt).not.toHaveBeenCalled();
  // It's 300 square, 50 from the top.
  native.colorAt.mockReturnValue('#25D366');
  await touchPicture(75, 200);
  expect(native.colorAt).toHaveBeenLastCalledWith(0.25, 0.5);
  // Past the picture counts as its edge, and see-through changes nothing.
  native.colorAt.mockReturnValue('');
  await touchPicture(290, 10);
  expect(native.colorAt).toHaveBeenLastCalledWith(290 / 300, 0);
  await press(done());
  expect(saved().categories[0].color).toBe('#25D366');
  await slide();
  expect(native.closePicture).toHaveBeenCalled();
});

test('takes a colour out of a photo, or off the screen where Android can', async () => {
  await start();
  await openDay();
  await press(named('Maps'));
  await press(named('more colors'));
  await openEyedropper();
  expect(native.openApps).toHaveBeenLastCalledWith(['b']);
  expect(words()).toContain('Choose a photo to pick a color from.');
  expect(pressable(props => props.label === 'Use screen')).toBeUndefined();
  const choose = () => press(pressable(props => props.label === 'Choose photo'));
  native.openPhoto.mockRejectedValueOnce(new Error('Not a picture'));
  await choose();
  expect(words()).toContain('That photo can’t be opened.');
  native.openPhoto.mockResolvedValueOnce({ uri: 'file:///photo', width: 900, height: 1200 });
  await choose();
  expect(words()).toContain('Drag over the picture to pick a color.');
  native.colorAt.mockReturnValue('#102030');
  await touchPicture(150, 100);
  expect(native.colorAt).toHaveBeenLastCalledWith(0.5, 0.25);
  expect(preview()).toBe('Maps, #102030, Hard to see in dark mode');

  native.hasScreenPicker.mockReturnValue(true);
  native.pickFromScreen.mockResolvedValueOnce('#00BCFF');
  await press(choice('Custom'));
  await openEyedropper();
  await press(pressable(props => props.label === 'Use screen'));
  expect(preview()).toBe('Maps, sky-400');
});

test('shows the past by week, for everything, a category or an app, and opens its days', async () => {
  const past = (...minutes: number[]) => ({ apps: [], days: minutes.map((time, at) => ({ date: `2026-12-${17 + at}`, time: time * 60_000, apps: [] })) });
  // From a Thursday to the Wednesday after.
  native.getHistory.mockImplementation(async apps => (apps ? past(10, 10, 10, 10, 20, 40, 5) : past(60, 60, 60, 60, 100, 200, 30)));
  await start();
  await openDay();
  await press(named('History'));
  expect(native.getHistory).toHaveBeenLastCalledWith(null);
  // Without today, which isn't over.
  expect(named('This week').props.accessibilityLabel).toBe('This week, 2 hours 30 minutes a day, 1 hour 30 minutes more than last week');
  expect(named('Last week').props.accessibilityLabel).toBe('Last week, 1 hour 0 minutes a day');
  expect(named('Today').props.accessibilityLabel).toBe('Today, 30 minutes');

  await press(named('Social'));
  expect(native.getHistory).toHaveBeenLastCalledWith(['a', 'd']);
  expect(named('This week').props.accessibilityLabel).toBe('This week, 30 minutes a day, 20 minutes more than last week');

  await press(named('Monday 21 Dec'));
  expect(native.getDays).toHaveBeenLastCalledWith('2026-12-21', '2026-12-21');
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  await press(named('Last week'));
  expect(native.getDays).toHaveBeenLastCalledWith('2026-12-14', '2026-12-20');
  await press(named('Maps'));
  await press(named('History'));
  expect(native.getHistory).toHaveBeenLastCalledWith(['b']);
});

test('an app has the colour of its icon, the same everywhere, until it is given one', async () => {
  const [chat, maps, clock, photo] = day.apps;
  const green = { ...maps, time: 30 * 60_000, color: '#1FA971' };
  native.getDays.mockResolvedValue({ ...day, apps: [chat, green, { ...clock, time: 20 * 60_000 }, photo] });
  native.getHistory.mockResolvedValue({
    apps: [chat, green, clock],
    days: [
      { date: '2026-12-23', time: 150 * 60_000, apps: [{ id: 'b', time: 80 * 60_000 }, { id: 'a', time: 60 * 60_000 }] },
      { date: '2026-12-24', time: 100 * 60_000, apps: [{ id: 'a', time: 90 * 60_000 }, { id: 'c', time: 5 * 60_000 }] },
    ],
  });
  await start();
  /** Of what has a part of its own, in order. */
  const colorsIn = (within: ReactTestInstance) =>
    within.findAll(node => node.type === ('View' as any)).flatMap(({ props }) => {
      const { flexGrow, backgroundColor } = Object.assign({}, ...[props.style].flat(3).filter(Boolean));
      return flexGrow > 0 && backgroundColor ? backgroundColor : [];
    });
  const { yellow, blue } = palettes.dark.slices;
  const { rest } = palettes.dark;
  const shown = fromIcon(palettes.dark, green.color);
  // Clock's is black, so it has the first that's free.
  expect(colorsIn(app.root)).toEqual([yellow, shown, blue, rest]);
  await openDay();
  expect(colorsIn(named('Maps'))).toEqual([shown]);
  expect(colorsIn(named('Clock'))).toEqual([blue]);
  await press(named('History'));
  // The most of both days comes first in each, and what's not in any app last.
  expect(colorsIn(named('Yesterday'))).toEqual([yellow, shown, rest]);
  expect(colorsIn(named('Today'))).toEqual([yellow, blue, rest]);
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  await press(named('Maps'));
  await press(named('pink'));
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(colorsIn(named('Maps'))).toEqual([palettes.dark.slices.pink]);
});

test('back from the colours changes nothing, and warns of ones that get lost', async () => {
  await start();
  await openDay();
  await press(named('Maps'));
  await press(named('more colors'));
  expect(preview()).toBe('Maps, Automatic');
  await press(named('red-950'));
  expect(preview()).toBe('Maps, red-950, Hard to see in dark mode');
  await press(named('yellow-200'));
  expect(preview()).toBe('Maps, yellow-200, Hard to see in light mode');
  await press(named('sky-600'));
  expect(preview()).toBe('Maps, sky-600');
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(native.saveCategories).not.toHaveBeenCalled();
});

test('keeps saved colours of any kind, and drops what is not one', async () => {
  const categories = [{ ...own.categories[0], color: '#FF8800' }, { ...own.categories[1], color: 'teal' }];
  native.getCategories.mockReturnValue(JSON.stringify({ ...own, categories, colors: { b: '#FF880', c: 'nope', d: '#ABCDEF' } }));
  await start();
  await openDay();
  await press(named('Maps'));
  await press(named('mint'));
  expect(saved().categories.map(({ color }: { color: string }) => color)).toEqual(['#FF8800', 'blue']);
  expect(saved().colors).toEqual({ b: 'mint', d: '#ABCDEF' });
});

test('starts without categories, and makes the first for an app', async () => {
  native.getCategories.mockReturnValue('');
  await start();
  await openDay();
  expect(words()).toContain('Tap an app to choose its color or category.');
  await press(named('Chat'));
  expect(words()).not.toContain('No category');
  await press(pressable(props => props.name === 'New category'));
  await slide();
  expect(pressable(props => props.label === 'Create').props.disabled).toBe(true);
  await act(async () => app.root.findAll(node => node.props.label === 'Name')[0].props.onChange(' Friends '));
  await press(named('heart'));
  await press(named('pink'));
  await press(named('Maps'));
  await press(pressable(props => props.label === 'Create'));
  const { categories, apps } = saved();
  expect(categories).toEqual([{ id: expect.any(String), name: 'Friends', icon: 'heart', color: 'pink' }]);
  expect(apps).toEqual({ a: categories[0].id, b: categories[0].id });
  await slide();
  expect(named('Friends').props.accessibilityLabel).toBe('Friends, 1 hour 31 minutes, 54%');
  expect(words()).not.toContain('Tap an app to choose its color or category.');
});

test('changes and deletes a category from the settings', async () => {
  const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await start();
  await openSettings();
  await openCategories();
  expect(named('Social').props.accessibilityLabel).toBe('Social, 2 apps');
  await press(named('Social'));
  await act(async () => app.root.findAll(node => node.props.label === 'Name')[0].props.onChange(''));
  expect(native.saveCategories).not.toHaveBeenCalled();
  await act(async () => app.root.findAll(node => node.props.label === 'Name')[0].props.onChange('People'));
  expect(saved().categories[0].name).toBe('People');
  await press(app.root.findAll(node => node.props.role === 'checkbox' && node.props.name === 'Chat')[0]);
  expect(saved().apps).toEqual({ a: '', d: 'own-1' });

  await press(named('Delete category'));
  await act(async () => ask.mock.lastCall![2]![1].onPress!());
  expect(saved().categories.map(({ name }: { name: string }) => name)).not.toContain('People');
});

test('an app is only ever in one category', async () => {
  await start();
  await openSettings();
  await openCategories();
  expect(named('Social').props.accessibilityLabel).toBe('Social, 2 apps');
  await press(named('Travel'));
  const chat = () => app.root.findAll(node => node.props.role === 'checkbox' && node.props.name === 'Chat')[0];
  expect(chat().props).toMatchObject({ state: { checked: false }, detail: 'In Social' });
  await press(chat());
  expect(chat().props).toMatchObject({ state: { checked: true }, detail: 'Moved from Social' });
  expect(saved().apps).toEqual({ a: 'own-2', d: 'own-1' });
  // Changing your mind puts it back.
  await press(chat());
  expect(saved().apps).toEqual({ a: 'own-1', d: 'own-1' });
  await press(chat());
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(named('Social').props.accessibilityLabel).toBe('Social, 1 app');
  expect(named('Travel').props.accessibilityLabel).toBe('Travel, 1 app');
});

test('follows the back gesture, and leaves the last one to Android', async () => {
  await start();
  expect(native.takeBack).toHaveBeenLastCalledWith(false);
  await openSettings();
  expect(native.takeBack).toHaveBeenLastCalledWith(true);
  await openCategories();
  await slide();

  // However far the finger goes, the page stays for the most part until it's let go of.
  const pulled = jest.spyOn(Animated.Value.prototype, 'setValue');
  await act(async () => { gesture({ phase: 'Start', progress: 0 }); gesture({ phase: 'Move', progress: 1 }); });
  expect(pulled.mock.lastCall![0]).toBeCloseTo(0.25);
  pulled.mockRestore();
  await act(async () => gesture({ phase: 'Cancel', progress: 0 }));
  await slide();
  expect(words()).toContain('New category');

  await act(async () => { gesture({ phase: 'Start', progress: 0 }); gesture({ phase: 'Commit', progress: 1 }); });
  await slide();
  expect(words()).not.toContain('New category');
  expect(native.takeBack).toHaveBeenLastCalledWith(true);

  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  expect(native.takeBack).toHaveBeenLastCalledWith(false);
  await slide();
  expect(words()).not.toContain('Channel');
});

test('keeps the apps in a category from 1.2 that was changed', async () => {
  const given = [
    { id: 'social', name: 'Friends', icon: 'chat', kind: 'social' },
    { id: 'games', name: 'Games', icon: 'game', kind: 'game' },
  ];
  native.getCategories.mockReturnValue(JSON.stringify({ categories: given, apps: { d: '' } }));
  await start();
  expect(saved()).toEqual({ categories: [{ id: 'social', name: 'Friends', icon: 'chat', color: 'yellow' }], apps: { a: 'social', d: '' }, colors: {}, goals: {} });
});

test('changes the theme', async () => {
  await start();
  await openSettings();
  expect(words()).toContain('#0C0D10');
  await press(choice('Light'));
  expect(native.setTheme).toHaveBeenCalledWith('Light');
  expect(words()).toContain('#F5F5F2');
});

test('only offers the nightly channel', async () => {
  await start();
  await openSettings();
  expect(choice('Stable').props.accessibilityState).toEqual({ checked: false, disabled: true });
  expect(choice('Nightly').props.accessibilityState).toEqual({ checked: true, disabled: false });
  await press(choice('Ask'));
  expect(native.setUpdateMode).toHaveBeenCalledWith('Ask');
});

test('offers an update that is ready', async () => {
  await start();
  await openSettings();
  await press(pressable(props => props.label === 'Check'));
  expect(native.checkForUpdate).toHaveBeenCalled();
  act(() => tell({ ...updates, ready: true, status: '1.1-nightly.2 is ready' }));
  await press(pressable(props => props.label === 'Update'));
  expect(native.installUpdate).toHaveBeenCalled();
});

test('leaves updates out where they cannot work', async () => {
  native.getUpdates.mockReturnValue({ ...updates, on: false });
  await start();
  await openSettings();
  expect(words()).not.toContain('Nightly');
});

const total = (...minutes: number[]) => minutes.map((time, at) => ({ date: plus(dateNow(), at + 1 - minutes.length), time: time * 60_000 }));

test('sets a goal, which then has a fire on Home', async () => {
  native.getTotals.mockImplementation(async apps => (apps ? total(30, 70, 50, 90) : total(300, 200, 200, 167)));
  native.getScreenTimeToday.mockResolvedValue(167 * 60_000);
  await start();
  expect(native.getTotals).not.toHaveBeenCalled();
  expect(words()).toContain('"today"');
  await press(named('Goals'));
  await slide();
  expect(words()).toContain('Set a goal to light it');
  await press(named('Everything'));
  // At least half of the days stayed under what it starts with.
  expect(words()).toContain('2 of the last 3');
  await press(named('More'));
  await press(done());
  await slide();
  expect(saved().goals).toEqual({ all: [{ from: dateNow(), limit: 225 }] });
  expect(named('Everything').props.accessibilityLabel).toBe('Everything, 58 minutes left of 3 hours 45 minutes');
  expect(words()).toContain('days in a row');
  // Going back to Home.
  await act(async () => gesture({ phase: 'Commit', progress: 1 }));
  await slide();
  expect(named('Goals').props.accessibilityLabel).toBe('Goals, 2 days in a row');
  expect(words()).toContain('58m left today');
  expect(pressable(props => props.accessibilityHint === 'Shows which apps').props.accessibilityLabel).toBe('2 hours 47 minutes of screen time today, 58 minutes left');
});

test('a goal for a category goes by its apps, and goes out when it is over', async () => {
  native.getCategories.mockReturnValue(JSON.stringify({ ...own, goals: { 'own-1': [{ from: '2020-01-01', limit: 60 }] } }));
  native.getTotals.mockResolvedValue(total(30, 20, 40, 50));
  await start();
  expect(native.getTotals).toHaveBeenLastCalledWith(['a', 'd']);
  expect(words()).toContain('"today"');
  await press(named('Goals'));
  expect(named('Goals').props.accessibilityLabel).toBe('Goals, 3 days in a row');
  expect(named('Social').props.accessibilityLabel).toBe('Social, 10 minutes left of 1 hour 0 minutes, 3 days in a row');
  native.getTotals.mockResolvedValue(total(30, 20, 40, 61));
  await act(async () => jest.advanceTimersByTime(15_000));
  expect(named('Social').props.accessibilityLabel).toBe('Social, 1 minute over of 1 hour 0 minutes');
  expect(words()).toContain('1m over today');
  await press(named('Social'));
  await press(named('Remove goal'));
  expect(saved().goals).toEqual({});
});
