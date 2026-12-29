import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

// Downloads over-the-air updates quietly. A downloaded update is used the next
// time the app starts, so there is no "restart now" prompt.
export function useAppUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    // expo-updates always serves the NEWEST update for this APK's version, so
    // an app that missed several updates jumps straight to the latest one.
    let fetched = false;
    const check = async () => {
      if (fetched) return;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) return;
        await Updates.fetchUpdateAsync();
        fetched = true;
      } catch (error) {
        console.log('Update check failed:', error);
      }
    };

    check();
    // Also check when the app comes back from the background, not only on cold start.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);
}
