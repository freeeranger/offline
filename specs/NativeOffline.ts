import { TurboModuleRegistry, type CodegenTypes, type TurboModule } from 'react-native';

export type Updates = {
  /** False in debug builds, which can't replace a published one. */
  on: boolean;
  version: string;
  /** Off, Ask or Auto */
  mode: string;
  /** Stable or Nightly */
  channel: string;
  /** One line about what it's doing, or empty. */
  status: string;
  busy: boolean;
  /** A newer version can be installed. */
  ready: boolean;
};

export type App = {
  id: string;
  name: string;
  /** Address of a picture. */
  icon: string;
  /** What Android has it down as, such as social or game, or empty. */
  kind: string;
  /** The one its picture is known by, as '#RRGGBB'. Empty if that's black, white or grey. */
  color: string;
};

export type AppTime = {
  id: string;
  name: string;
  icon: string;
  kind: string;
  color: string;
  /** Milliseconds */
  time: number;
};

export type Back = {
  /** Start, Move, Cancel or Commit */
  phase: string;
  /** How far the finger has come, 0 to 1. */
  progress: number;
};

export type Day = {
  /** Milliseconds in apps. */
  total: number;
  /** Milliseconds on the home screen and on the lock screen, which aren't in the total. */
  home: number;
  lock: number;
  /** Longest first. Leaves out the home screen and other things that aren't apps of their own. */
  apps: AppTime[];
};

export type Past = {
  /** Such as 2026-12-24. */
  date: string;
  /** Milliseconds */
  time: number;
  /** The ones that came to a minute or more, longest first. Empty if some apps were asked for. */
  apps: { id: string; time: number }[];
};

export type Total = {
  date: string;
  /** Milliseconds */
  time: number;
};

export type History = {
  /** First to last. It ends with today so far. Days nobody knows about aren't in it. */
  days: Past[];
  /** Everything that's in the days. */
  apps: App[];
};

/** To take colours from. */
export type Picture = {
  /** Address of it. */
  uri: string;
  width: number;
  height: number;
};

/** What Android does for the app. Made in android/app/src/main/java/dev/freeranger/offline/OfflineModule.kt. */
export interface Spec extends TurboModule {
  /** System, Light or Dark */
  getTheme(): string;
  setTheme(theme: string): void;

  hasUsageAccess(): boolean;
  openUsageAccess(): void;
  openAppInfo(): void;
  /** Milliseconds in apps since midnight. */
  getScreenTimeToday(): Promise<number>;
  /** From one date to another, such as 2026-12-24, added up. Empty is today. */
  getDays(from: string, to: string): Promise<Day>;
  /** How long each day was, in all or in some apps. */
  getHistory(apps: string[] | null): Promise<History>;
  /** The same without what's in the days, which is quicker. */
  getTotals(apps: string[] | null): Promise<Total[]>;
  /** Every app that can be opened, by name. */
  getApps(): Promise<App[]>;

  /** What saveCategories was last given, or empty. */
  getCategories(): string;
  saveCategories(categories: string): void;

  /** Opens the apps' own pictures as one. Null if they have none. */
  openApps(ids: string[]): Promise<Picture | null>;
  /** Lets the user open one of their photos. Null if they don't. */
  openPhoto(): Promise<Picture | null>;
  closePicture(): void;
  /** From the picture that's open, 0 to 1 both ways. '#RRGGBB', or empty where there's nothing to see. */
  colorAt(x: number, y: number): string;
  /** Whether Android has an eyedropper of its own, for anything on the screen. */
  hasScreenPicker(): boolean;
  /** '#RRGGBB', or null if nothing was picked. */
  pickFromScreen(): Promise<string | null>;

  /** Whether back is for a page of ours. If not, it's Android's: it leaves the app. */
  takeBack(yes: boolean): void;
  readonly onBack: CodegenTypes.EventEmitter<Back>;

  getUpdates(): Updates;
  setUpdateMode(mode: string): void;
  setUpdateChannel(channel: string): void;
  checkForUpdate(): void;
  installUpdate(): void;
  readonly onUpdatesChange: CodegenTypes.EventEmitter<Updates>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('Offline');
