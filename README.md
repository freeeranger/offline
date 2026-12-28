# offline

Shows today's screen time, big, in the middle of the screen. Android 12 and later, in React Native.

- **Get it:** https://apps.t.freeranger.dev/offline-nightly.apk. From then on it updates itself.
- The number is the time spent in apps since midnight, like Android's own Digital Wellbeing. The home and lock screen aren't in
  it: the day page says how long those were.
- Neither is what isn't on the phone's own screen while it's on: Android Auto, which is up in the car for the whole drive, and
  screensavers.
- The strip under it is what the day went to, in the same colours as everywhere else.
- The longest bar of a day is as long as there's room for and the others go by that one. The percentage is of the whole day.
- Tapping it shows the day by category and app: the time each was in front, while the screen was on, and how much of the whole
  that is. Apps that didn't come to a minute share a row that unfolds, and what's left over is parts of Android.
- The ring at the top is the same day as a circle, with a slice for every row below in the colour of its bar. A tap on one shows
  what it is.
- Tapping a category unfolds the apps in it, tapping an app chooses its colour and category. There are none until you make them,
  there or in the settings, which is also where to change them and their colours.
- An app has the colour of its icon, brought to about the lightness and strength of the others so that they go together. Icons in black and white
  have none, so those apps get one of ours. A chosen colour, or the one of its category, goes first.
- A chosen colour is one of twelve that suit both the dark and the light, or through the palette any other: all of Tailwind's, by
  eye or hex, or with an eyedropper out of the apps' own icons or a photo. Those stay exactly as chosen in both. From Android 17
  it can also use Android's own eyedropper, for anything on the screen.
- Pages come in from the right and go back out there. On Android 14 and later the back gesture first pulls them a quarter of
  the way, to show what's below.
- The history's arrow says how much more or less a day that was than the week before.
- The history has every day by week, each split up like the strip: all of it, one category, or one app (from what opens when the app is tapped). A tap opens a
  day or a whole week as today's page does. Android only remembers a week or so, so offline writes each day down once it's over,
  also when it isn't opened. The first time it takes over what Android still has.
- Everything and every category can have a goal: at most so long a day. The strip then has the room that's left, and the fire in
  the corner opens the goals. How many days in a row a goal was met is in its fire, which grows after 3, 7, 14 and 30 days. The one
  for everything is blue from then on, the others have their category's colour. Without a goal for everything, the corner has
  the category that's been going for longest.
- Today only counts once it's over, but going over the goal puts the fire out at once. Whole minutes count, so 4h 0m is still
  within 4 hours. Days that nobody knows about neither count nor break it.
- A day goes by the goal it had. The first goal also goes for the days before it, so there can be a streak right away.
- It needs Usage access, which Android only lets you turn on by hand. Nothing it reads leaves the phone.

## What's where

| | |
|---|---|
| `src/` | The screens: `Home.tsx`, `Day.tsx`, `History.tsx`, `Categories.tsx`, `Category.tsx`, `Ring.tsx`, `Sort.tsx` (an app's colour and category), `PickColor.tsx` (any colour, with `Spectrum.tsx` to pick by eye and `Eyedropper.tsx`), `Goals.tsx` with `SetGoal.tsx`, `Settings.tsx`. `Tabs.tsx` is what the history picks a category with. Colours and fonts are in `theme.ts` |
| `src/breakdown.ts` | What a day is split into, and which colour each part has. `Stack.tsx` draws that as a line: the strip, and the bars of the history |
| `src/useCategories.tsx` | The categories and which app is in which, saved on the phone as JSON |
| `src/streaks.ts` | What a goal is, when it's met and what counts as a streak. They're saved with the categories, and `useGoals.tsx` keeps them up to date |
| `src/navigation.tsx` | Opening and closing pages, and following the back gesture |
| `specs/NativeOffline.ts` | What JavaScript can ask of Android. React Native generates the bridge from it |
| `android/app/src/main/java/` | The answers: `OfflineModule.kt`, `ScreenTime.kt` (the counting), `History.kt` (the days that are over, in a database; raise `COUNTING` there when the counting changes, and it counts the days Android remembers again), `Apps.kt` (names, pictures, their colours, and kinds), `Pictures.kt` (what the eyedropper reads from), `BackGesture.kt`, `Flames.kt`, `Theme.kt` |
| `scripts/flames.mjs` | Draws the fire, frame by frame. After changing it, run `npm run flames`. `Flames.kt` shows it in any colour, and `src/Flame.tsx` puts the number in |
| `scripts/tailwind.mjs` | Makes `src/tailwind.ts`. After updating Tailwind, run `npm run colors` |
| `scripts/icons.mjs` | The icons, from Hugeicons only. Add a line there and run `npm run icons` |
| `logo/` | The mark, for light and dark, and the icon. In the app they're `res/drawable/icon.xml` and `splash.xml` |

## Put out a new version

Raise `versionCode` in `android/app/build.gradle.kts`, then:

    npm run nightly

Versions go as in the other apps: `x.y.z`, kept in `package.json` only. A nightly adds how many builds there have been, such as
`1.5.0-nightly.11`, as in Range. So between nightlies only `versionCode` goes up; raise `x.y.z` for a stable release.

It builds, signs and publishes to the Nightly channel, and the phones that have it update themselves. `npm run nightly --
--check <folder>` only builds. This is `~/dev/app-updates`; its README says how it works and where the key is.

**Stable** is there in the settings but can't be picked yet. When it's time: `scripts/publish.sh` without `--nightly`, and
empty `NOT_YET` in `src/Settings.tsx`.

## Work on it

    npm install
    npm test && npm run typecheck
    cd android && ./gradlew :app:testDebugUnitTest :updates:testDebugUnitTest      (add -Px86Tests on the ARM machine)
    npm start, and npm run android      with a phone connected; debug builds have no updates section

On the ARM machine Android's compilers run in an emulator: set `QEMU_LD_PREFIX` as `scripts/publish.sh` does before building
with Gradle directly.

After updating React Native, run the Kotlin tests: `BackGesture.kt` takes out a part of it that would keep Android from
showing the home screen behind the app during the back gesture.

Figtree is under the SIL Open Font License, the icons are Hugeicons' free Stroke Rounded set (MIT),
and the colours in `src/tailwind.ts` are Tailwind's (MIT).
