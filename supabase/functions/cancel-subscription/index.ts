// Cancels the signed-in user's subscription at the end of the current paid
// period: no further charges, and Premium stays until the period ends.
import { adminClient, handle, HttpError, isActive, json, razorpay, requireUser } from '../_shared/razorpay.ts';

Deno.serve(
  handle(async (req) => {
    const admin = adminClient();
    const user = await requireUser(req, admin);

    const { data: row } = await admin
      .from('subscriptions')
      .select('razorpay_subscription_id, current_period_end, cancel_at_period_end')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!row?.razorpay_subscription_id || !isActive(row)) throw new HttpError(404, 'No active subscription.');
    if (row.cancel_at_period_end) return json(200, { ok: true });

    await razorpay(`/subscriptions/${row.razorpay_subscription_id}/cancel`, { cancel_at_cycle_end: 1 });

    const { error } = await admin
      .from('subscriptions')
      .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() })
      .eq('user_id', user.id);
    if (error) throw error;

    return json(200, { ok: true });
  })
);
