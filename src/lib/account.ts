import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

// Deletes the account on the server, then clears the session on this phone.
export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { body: {} });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      if (payload?.error) throw new Error(payload.error);
    }
    throw new Error('Could not delete your account. Check your connection and try again.');
  }
  // The account no longer exists on the server, so only sign out locally.
  await supabase.auth.signOut({ scope: 'local' });
}
