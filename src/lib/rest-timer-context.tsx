import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Vibration } from 'react-native';

// One rest timer for the whole workout, so it keeps running when you save an
// exercise and move on to the next one.

type RestTimerValue = {
  length: number;
  endsAt: number | null;
  done: boolean;
  start: (seconds?: number) => void;
  addTime: (seconds: number) => void;
  stop: () => void;
};

const RestTimerContext = createContext<RestTimerValue | null>(null);

// Two long buzzes: easy to feel through a pocket or on a bench.
const DONE_PATTERN = [0, 450, 180, 450];

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [length, setLength] = useState(90);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (endsAt === null) return;

    function finish() {
      setEndsAt(null);
      setDone(true);
      Vibration.vibrate(DONE_PATTERN);
      AccessibilityInfo.announceForAccessibility('Rest over');
    }

    const wait = endsAt - Date.now();
    if (wait <= 0) {
      finish();
      return;
    }

    const timeout = setTimeout(finish, wait);
    // Timers can pause while the app is in the background; catch up on return.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= endsAt) finish();
    });

    return () => {
      clearTimeout(timeout);
      subscription.remove();
    };
  }, [endsAt]);

  const value: RestTimerValue = {
    length,
    endsAt,
    done,
    start(seconds = length) {
      setLength(seconds);
      setDone(false);
      setEndsAt(Date.now() + seconds * 1000);
    },
    addTime(seconds) {
      setEndsAt((current) => (current === null ? current : current + seconds * 1000));
    },
    stop() {
      setEndsAt(null);
      setDone(false);
    },
  };

  return <RestTimerContext.Provider value={value}>{children}</RestTimerContext.Provider>;
}

export function useRestTimer() {
  const value = useContext(RestTimerContext);
  if (!value) throw new Error('useRestTimer must be used inside RestTimerProvider');
  return value;
}
