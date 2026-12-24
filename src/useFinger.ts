import { useRef, useState } from 'react';
import { Keyboard, PanResponder } from 'react-native';

/**
 * Follows a finger over a view, from where it lands: give the view what this returns. Places are measured from the view's own
 * corner, so nothing on it may catch touches. The page doesn't scroll along.
 */
export function useFinger(onMove: (x: number, y: number) => void, onHold?: (held: boolean) => void) {
  const latest = useRef({ onMove, onHold });
  latest.current = { onMove, onHold };
  const [handlers] = useState(() => {
    let from = { x: 0, y: 0 };
    const end = () => latest.current.onHold?.(false);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent }) => {
        Keyboard.dismiss();
        from = { x: nativeEvent.locationX, y: nativeEvent.locationY };
        latest.current.onHold?.(true);
        latest.current.onMove(from.x, from.y);
      },
      onPanResponderMove: (_, { dx, dy }) => latest.current.onMove(from.x + dx, from.y + dy),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    }).panHandlers;
  });
  return handlers;
}
