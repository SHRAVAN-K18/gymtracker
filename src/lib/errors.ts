// Turns Supabase / network errors into sentences a person can act on.
// Unknown errors fall back to a plain retry message rather than server text.

type MaybeError = { message?: string; code?: string } | null | undefined;

export function friendlyError(error: MaybeError, fallback = 'Something went wrong. Try again.') {
  if (!error) return fallback;
  const message = (error.message ?? '').toLowerCase();

  if (message.includes('network') || message.includes('fetch') || message.includes('timeout')) {
    return 'No connection. Check your internet and try again.';
  }
  if (message.includes('invalid login credentials')) {
    return 'That email and password don’t match. Check them and try again.';
  }
  if (message.includes('email not confirmed')) {
    return 'Confirm your email first. Open the link we sent you, then log in.';
  }
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'An account with this email already exists. Log in instead.';
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'Too many tries. Wait a minute and try again.';
  }
  if (message.includes('password should be')) {
    return 'Choose a longer password: at least 6 characters.';
  }
  if (message.includes('jwt') || message.includes('not authenticated')) {
    return 'Your session ended. Log in again.';
  }
  if (error.code === '23505') return 'That already exists.';
  return fallback;
}
