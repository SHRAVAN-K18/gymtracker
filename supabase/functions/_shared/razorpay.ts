// Shared helpers for the Razorpay Edge Functions. Runs on Supabase (Deno).
// Secrets live in Supabase → Edge Functions → Secrets, never in the app.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type Plan = 'monthly' | 'yearly';

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new HttpError(503, `Payments are not set up yet (missing ${name}).`);
  return value;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Lets the web build call these functions. Safe with '*': every request is
// still checked by its Supabase token (or, for the webhook, its signature).
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') {
      // Allow whatever headers the client library asks to send.
      const asked = req.headers.get('Access-Control-Request-Headers');
      return new Response('ok', { headers: asked ? { ...CORS, 'Access-Control-Allow-Headers': asked } : CORS });
    }
    if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
    try {
      return await fn(req);
    } catch (err) {
      if (err instanceof HttpError) return json(err.status, { error: err.message });
      console.error(err);
      return json(500, { error: 'Something went wrong. Try again.' });
    }
  };
}

// Service-role client: bypasses RLS, so only use it after checking who is asking.
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
}

// The signed-in user making the request, from their Supabase access token.
export async function requireUser(req: Request, admin: SupabaseClient) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Sign in first.');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sign in first.');
  return data.user;
}

export async function razorpay(path: string, body?: unknown) {
  const auth = btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`);
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Razorpay error', res.status, data);
    throw new HttpError(502, data?.error?.description ?? 'The payment provider returned an error.');
  }
  return data;
}

export function isActive(row: { current_period_end: string | null } | null) {
  return !!row?.current_period_end && new Date(row.current_period_end) > new Date();
}
