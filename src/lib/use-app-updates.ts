import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';

export function useAppUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    // expo-updates always serves the NEWEST update for this APK's version, so
    // an app that missed several updates jumps straight to the latest one.
    let prompted = false;
    const check = async () => {
      if (prompted) return;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) return;

        await Updates.fetchUpdateAsync();
        prompted = true;

        Alert.alert('Update available', 'A new version of GymTracker is ready.', [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart now', onPress: () => Updates.reloadAsync() },
        ]);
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