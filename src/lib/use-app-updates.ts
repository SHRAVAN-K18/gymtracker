import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Alert } from 'react-native';

export function useAppUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (!check.isAvailable) return;

        await Updates.fetchUpdateAsync();

        Alert.alert('Update available', 'A new version of GymTracker is ready.', [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart now', onPress: () => Updates.reloadAsync() },
        ]);
      } catch (error) {
        console.log('Update check failed:', error);
      }
    })();
  }, []);
}