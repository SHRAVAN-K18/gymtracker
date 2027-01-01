import {
  FamiljenGrotesk_400Regular,
  FamiljenGrotesk_500Medium,
  FamiljenGrotesk_600SemiBold,
  FamiljenGrotesk_700Bold,
} from '@expo-google-fonts/familjen-grotesk';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { useAppUpdates } from '@/lib/use-app-updates';
import { ApkUpdateGate } from '@/components/apk-update-gate';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { handleAuthDeepLink } from '@/lib/auth-deep-link';
import { PremiumProvider } from '@/lib/premium-context';
import { RestTimerProvider } from '@/lib/rest-timer-context';
import { Colors } from '@/constants/theme';
import { LoadingState, Screen } from '@/components/ui';

// Screens reachable without a session. Visiting these WHILE already logged in
// bounces to /home — except reset-password, which legitimately gets a
// short-lived "recovery" session and must not be redirected away from.
const PUBLIC_ROUTES = new Set(['index', 'login', 'signup', 'forgot-password', 'reset-password', 'legal']);
const REDIRECT_HOME_IF_LOGGED_IN = new Set(['index', 'login', 'signup']);

function useAuthDeepLinks() {
  useEffect(() => {
    Linking.getInitialURL().then(handleAuthDeepLink);
    const subscription = Linking.addEventListener('url', ({ url }) => handleAuthDeepLink(url));
    return () => subscription.remove();
  }, []);
}

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { session, initializing } = useAuth();
  
  const segments = useSegments();
  const router = useRouter();

  useAuthDeepLinks();
  useAppUpdates();

  useEffect(() => {
    if (initializing) return;

    const current = segments[0] ?? 'index';
    const isPublicRoute = PUBLIC_ROUTES.has(current);

    if (!session && !isPublicRoute) {
      router.replace('/login');
    } else if (session && REDIRECT_HOME_IF_LOGGED_IN.has(current)) {
      router.replace('/home');
    }
  }, [session, initializing, segments, router]);

  if (initializing) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    FamiljenGrotesk_400Regular,
    FamiljenGrotesk_500Medium,
    FamiljenGrotesk_600SemiBold,
    FamiljenGrotesk_700Bold,
  });

  // If the fonts fail to load the app still opens, in the system font.
  if (!fontsLoaded && !fontError) return <Screen />;

  return (
    <AuthProvider>
      <PremiumProvider>
        <RestTimerProvider>
        <StatusBar style="light" />
        <RouteGuard>
          <ApkUpdateGate />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.background },
            }}
          />
        </RouteGuard>
        </RestTimerProvider>
      </PremiumProvider>
    </AuthProvider>
  );
}