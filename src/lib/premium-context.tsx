import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth-context';
import { isActive, type Subscription } from '@/lib/premium';
import { supabase } from '@/lib/supabase';

type PremiumContextValue = {
  isPremium: boolean;
  subscription: Subscription | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const PremiumContext = createContext<PremiumContextValue>({
  isPremium: false,
  subscription: null,
  loading: true,
  refresh: async () => {},
});

// Premium status for the signed-in user. The database decides it (the
// subscriptions row is written only by the payment webhook); this just reads it.
export function PremiumProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setSubscription(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end, cancel_at_period_end')
      .eq('user_id', userId)
      .maybeSingle();
    // If the table isn't there yet, everyone is simply on the free plan.
    setSubscription(error ? null : (data as Subscription | null));
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Re-check when the user comes back to the app, e.g. after paying in the browser.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return (
    <PremiumContext.Provider value={{ isPremium: isActive(subscription), subscription, loading, refresh }}>
      {children}
    </PremiumContext.Provider>
  );
}

export function usePremium() {
  return useContext(PremiumContext);
}
