import { useEffect } from 'react';
import { AppState } from 'react-native';

const EVERY = 15_000;

/** Calls refresh now, when the app comes back (such as from Android's settings), and every so often while it's showing. */
export function useKeptFresh(refresh: () => void) {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const follow = (state: string) => {
      clearInterval(timer);
      if (state !== 'active') return;
      refresh();
      timer = setInterval(refresh, EVERY);
    };
    // It's being opened, though AppState may not have caught up with that yet.
    follow('active');
    const subscription = AppState.addEventListener('change', follow);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [refresh]);
}
