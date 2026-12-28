// Permanently deletes the signed-in user's account.
// 1. Cancels any Razorpay subscription right away, so they are never charged again.
// 2. Removes their profile photos from storage.
// 3. Deletes the login account. Every table row that belongs to the user is
//    removed with it (on delete cascade in schema.sql).
// Payment records stay with Razorpay, as tax law requires.
import { adminClient, handle, HttpError, json, razorpay, requireUser } from '../_shared/razorpay.ts';

const ENDED = new Set(['halted', 'cancelled', 'completed', 'expired']);

Deno.serve(
  handle(async (req) => {
    const admin = adminClient();
    const user = await requireUser(req, admin);

    const { data: sub } = await admin
      .from('subscriptions')
      .select('razorpay_subscription_id, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (sub?.razorpay_subscription_id && !ENDED.has(sub.status)) {
      try {
        await razorpay(`/subscriptions/${sub.razorpay_subscription_id}/cancel`, { cancel_at_cycle_end: 0 });
      } catch (err) {
        // A checkout that was never paid can't always be cancelled, and there's
        // nothing to charge. Anything else: stop, rather than leave a live
        // subscription billing an account that no longer exists.
        if (sub.status !== 'created') {
          console.error('Cancel before delete failed', err);
          throw new HttpError(502, 'Could not cancel your subscription. Your account was not deleted. Try again.');
        }
      }
    }

    const { data: files } = await admin.storage.from('avatars').list(user.id);
    if (files?.length) {
      await admin.storage.from('avatars').remove(files.map((f) => `${user.id}/${f.name}`));
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;

    return json(200, { ok: true });
  })
);
