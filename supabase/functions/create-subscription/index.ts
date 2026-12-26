// Starts a Razorpay subscription for the signed-in user and returns the
// Razorpay-hosted checkout link. Premium is NOT granted here: it is granted
// only when Razorpay confirms the payment through razorpay-webhook.
import { adminClient, env, handle, HttpError, isActive, json, razorpay, requireUser, type Plan } from '../_shared/razorpay.ts';

// How many billing cycles the mandate covers (about 10 years either way).
const TOTAL_COUNT: Record<Plan, number> = { monthly: 120, yearly: 10 };

Deno.serve(
  handle(async (req) => {
    const admin = adminClient();
    const user = await requireUser(req, admin);

    const { plan } = (await req.json().catch(() => ({}))) as { plan?: Plan };
    if (plan !== 'monthly' && plan !== 'yearly') throw new HttpError(400, 'Choose monthly or yearly.');

    const { data: existing } = await admin
      .from('subscriptions')
      .select('current_period_end, cancel_at_period_end')
      .eq('user_id', user.id)
      .maybeSingle();
    if (isActive(existing)) {
      const until = new Date(existing!.current_period_end!).toDateString();
      throw new HttpError(
        409,
        existing!.cancel_at_period_end
          ? `Premium stays active until ${until}. You can subscribe again after that.`
          : 'You already have Premium.'
      );
    }

    const planId = env(plan === 'monthly' ? 'RAZORPAY_PLAN_MONTHLY' : 'RAZORPAY_PLAN_YEARLY');
    const subscription = await razorpay('/subscriptions', {
      plan_id: planId,
      total_count: TOTAL_COUNT[plan],
      quantity: 1,
      customer_notify: 1,
      notes: { user_id: user.id },
    });

    const { error } = await admin.from('subscriptions').upsert({
      user_id: user.id,
      plan,
      status: subscription.status ?? 'created',
      razorpay_subscription_id: subscription.id,
      cancel_at_period_end: false,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    return json(200, { url: subscription.short_url });
  })
);
