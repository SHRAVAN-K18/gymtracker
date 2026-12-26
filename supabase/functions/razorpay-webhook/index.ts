// Receives subscription events from Razorpay. This is the ONLY place that
// grants or removes Premium. Every request must carry a valid
// X-Razorpay-Signature (HMAC-SHA256 of the raw body with the webhook secret);
// anything else is rejected. Deploy with JWT verification turned off, since
// Razorpay can't send a Supabase token: the signature is the authentication.
import { adminClient, env, handle, HttpError, json } from '../_shared/razorpay.ts';

const encoder = new TextEncoder();

async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const toIso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

// Statuses where the user should lose Premium right away.
const ENDED = new Set(['halted', 'cancelled', 'completed', 'expired', 'paused']);

Deno.serve(
  handle(async (req) => {
    const raw = await req.text();
    const signature = req.headers.get('X-Razorpay-Signature') ?? '';
    const expected = await hmacHex(env('RAZORPAY_WEBHOOK_SECRET'), raw);
    if (!timingSafeEqual(signature, expected)) throw new HttpError(401, 'Bad signature.');

    const event = JSON.parse(raw);
    const sub = event?.payload?.subscription?.entity;
    if (!sub?.id) return json(200, { ignored: true }); // not a subscription event

    const admin = adminClient();

    // Apply each delivery once (Razorpay retries until it gets a 2xx).
    const eventId = req.headers.get('X-Razorpay-Event-Id');
    if (eventId) {
      const { error } = await admin.from('razorpay_events').insert({ event_id: eventId });
      if (error?.code === '23505') return json(200, { duplicate: true });
      if (error) throw error;
    }

    // Find whose subscription this is: by our stored id first, else by the
    // user id we put in its notes when we created it.
    let { data: row } = await admin
      .from('subscriptions')
      .select('user_id, razorpay_subscription_id, last_event_at')
      .eq('razorpay_subscription_id', sub.id)
      .maybeSingle();
    if (!row && sub.notes?.user_id) {
      const found = await admin
        .from('subscriptions')
        .select('user_id, razorpay_subscription_id, last_event_at')
        .eq('user_id', sub.notes.user_id)
        .maybeSingle();
      // Only adopt it if the user has no other subscription on record, so a
      // late event from an old subscription can't override a newer one.
      if (found.data && !found.data.razorpay_subscription_id) row = found.data;
    }
    if (!row) return json(200, { ignored: 'unknown subscription' });

    const eventAt = toIso(event.created_at) ?? new Date().toISOString();
    if (row.last_event_at && new Date(row.last_event_at) > new Date(eventAt)) {
      return json(200, { ignored: 'stale event' });
    }

    const status: string = sub.status ?? 'created';
    let periodEnd = toIso(sub.current_end);
    if (ENDED.has(status)) {
      const now = new Date().toISOString();
      periodEnd = periodEnd && periodEnd < now ? periodEnd : now;
    }

    const update: Record<string, unknown> = {
      status,
      razorpay_subscription_id: sub.id,
      last_event_at: eventAt,
      updated_at: new Date().toISOString(),
    };
    if (periodEnd) update.current_period_end = periodEnd;
    if (ENDED.has(status)) update.cancel_at_period_end = false;

    const { error } = await admin.from('subscriptions').update(update).eq('user_id', row.user_id);
    if (error) throw error;

    return json(200, { ok: true });
  })
);
