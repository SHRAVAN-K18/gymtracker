import { FunctionsHttpError } from '@supabase/supabase-js';
import { Href, router } from 'expo-router';
import { Alert } from 'react-native';

import { supabase } from '@/lib/supabase';

export type Plan = 'monthly' | 'yearly';

// Display prices only. What users are actually charged is set by the Razorpay
// plans (RAZORPAY_PLAN_MONTHLY / RAZORPAY_PLAN_YEARLY): keep the two in sync.
export const PLANS: Record<Plan, { label: string; price: string; period: string; note?: string }> = {
  monthly: { label: 'Monthly', price: '₹99', period: 'month' },
  yearly: { label: 'Yearly', price: '₹799', period: 'year', note: 'Save 33%' },
};

// While off: the Premium tab is hidden and free limits are not applied,
// because nobody could pay to lift them.
export const PAYMENTS_LIVE = true;

// Razorpay is in test mode: no real money moves and real cards are refused.
// Shows a demo note with Razorpay's test card on the Premium screen.
// Set to false when the live Razorpay keys go into Supabase.
export const TEST_PAYMENTS = true;
export const TEST_CARD = { number: '4718 6091 0820 4366', expiry: 'any future date', cvv: 'any 3 digits' };

// Must match public.can_add_template() in supabase/schema.sql.
export const FREE_TEMPLATE_LIMIT = 3;

// Shown when a free user hits a premium-only limit or feature.
export function showUpgrade(message: string) {
  Alert.alert('Premium feature', message, [
    { text: 'Not now', style: 'cancel' },
    { text: 'See Premium', onPress: () => router.push('/premium' as Href) },
  ]);
}

export const TEMPLATE_LIMIT_MESSAGE = `Free accounts can keep ${FREE_TEMPLATE_LIMIT} templates. Get Premium for unlimited templates.`;

export type Subscription = {
  plan: Plan | null;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export function isActive(sub: Subscription | null) {
  return !!sub?.current_period_end && new Date(sub.current_period_end) > new Date();
}

async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // Show the function's own message ("You already have Premium.") when it sent one.
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      if (payload?.error) throw new Error(payload.error);
    }
    throw new Error('Payments are not available right now. Try again later.');
  }
  return data as T;
}

// Returns the Razorpay checkout link to open in the browser.
export async function startCheckout(plan: Plan) {
  const { url } = await callFunction<{ url: string }>('create-subscription', { plan });
  if (!url) throw new Error('Could not start checkout. Try again.');
  return url;
}

export async function cancelSubscription() {
  await callFunction('cancel-subscription', {});
}
