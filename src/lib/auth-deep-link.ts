import * as Linking from 'expo-linking';
import { router } from 'expo-router';

import { supabase } from '@/lib/supabase';

/**
 * Supabase auth emails redirect back into the app as either:
 *  - PKCE flow:      gymtracker://reset-password?code=XXXX
 *  - Implicit flow:  gymtracker://reset-password#access_token=XXX&refresh_token=YYY&type=recovery
 *
 * `detectSessionInUrl` (supabase-js) only works in a browser, so on native we
 * have to parse the incoming URL ourselves and turn it into a session.
 */
export async function handleAuthDeepLink(url: string | null) {
  if (!url) return;

  const { queryParams } = Linking.parse(url);
  const code = queryParams?.code;

  if (typeof code === 'string') {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) router.replace('/reset-password');
    else console.log('exchangeCodeForSession error:', error.message);
    return;
  }

  const hash = url.split('#')[1];
  if (!hash) return;

  const params = new URLSearchParams(hash);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  const type = params.get('type');

  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) {
      console.log('setSession error:', error.message);
      return;
    }
    if (type === 'recovery') {
      router.replace('/reset-password');
    }
  }
}