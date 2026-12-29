import { Href, router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Header, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import {
  cancelSubscription,
  FREE_TEMPLATE_LIMIT,
  PLANS,
  startCheckout,
  TEST_CARD,
  TEST_PAYMENTS,
  type Plan,
} from '@/lib/premium';
import { usePremium } from '@/lib/premium-context';

const FEATURES: { title: string; body: string; ready: boolean }[] = [
  {
    title: 'Unlimited templates',
    body: `Free accounts keep ${FREE_TEMPLATE_LIMIT}. Save every routine you run.`,
    ready: true,
  },
  {
    title: 'Muscle map',
    body: 'See the muscles each workout hit, highlighted on a body diagram.',
    ready: false,
  },
  {
    title: 'Advanced analytics',
    body: 'Volume per muscle group, estimated 1-rep max trends and weekly reports.',
    ready: false,
  },
  {
    title: 'Export your data',
    body: 'Download your full workout history as a CSV file.',
    ready: false,
  },
  {
    title: 'Themes',
    body: 'Extra backgrounds and accent styles.',
    ready: false,
  },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export default function PremiumScreen() {
  const insets = useSafeAreaInsets();
  const { isPremium, subscription, refresh } = usePremium();
  const [plan, setPlan] = useState<Plan>('yearly');
  const [busy, setBusy] = useState(false);

  async function subscribe() {
    setBusy(true);
    try {
      const url = await startCheckout(plan);
      // Razorpay's hosted checkout opens in the browser. Premium turns on once
      // Razorpay confirms the payment; the app re-checks when you come back.
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert('Could not start checkout', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function confirmCancel() {
    Alert.alert(
      'Cancel Premium?',
      'You won’t be charged again. Premium stays on until the end of the period you’ve paid for.',
      [
        { text: 'Keep Premium', style: 'cancel' },
        {
          text: 'Cancel subscription',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await cancelSubscription();
              await refresh();
            } catch (err) {
              Alert.alert('Could not cancel', (err as Error).message);
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title="Premium" back={false} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {isPremium && subscription?.current_period_end ? (
          <Card style={styles.statusCard}>
            <Text style={styles.statusEyebrow}>YOUR PLAN</Text>
            <Text style={styles.statusTitle}>
              Premium{subscription.plan ? ` · ${PLANS[subscription.plan].label}` : ''}
            </Text>
            <Text style={styles.statusBody}>
              {subscription.cancel_at_period_end
                ? `Cancelled. Premium ends on ${formatDate(subscription.current_period_end)}.`
                : `Renews on ${formatDate(subscription.current_period_end)}.`}
            </Text>
            {!subscription.cancel_at_period_end && (
              <Button label="Cancel subscription" variant="ghost" onPress={confirmCancel} loading={busy} />
            )}
          </Card>
        ) : (
          <Text style={styles.lead}>Everything in the free app, plus:</Text>
        )}

        <View style={styles.features}>
          {FEATURES.map((feature) => (
            <View key={feature.title} style={styles.feature}>
              <View style={[styles.featureMark, !feature.ready && styles.featureMarkSoon]} />
              <View style={styles.featureText}>
                <View style={styles.featureTitleRow}>
                  <Text style={styles.featureTitle}>{feature.title}</Text>
                  {!feature.ready && <Text style={styles.soon}>SOON</Text>}
                </View>
                <Text style={styles.featureBody}>{feature.body}</Text>
              </View>
            </View>
          ))}
        </View>

        {!isPremium && (
          <>
            {TEST_PAYMENTS && (
              <Card style={styles.demoCard}>
                <Text style={styles.statusEyebrow}>DEMO MODE</Text>
                <Text style={styles.statusBody}>
                  Payments run in Razorpay test mode. No real money is taken and real cards won&apos;t
                  work. To try it, pay with this test card:
                </Text>
                <Text style={styles.demoCardNumber} selectable>
                  {TEST_CARD.number}
                </Text>
                <Text style={styles.statusBody}>
                  Expiry: {TEST_CARD.expiry} · CVV: {TEST_CARD.cvv}. If asked for a code, enter the one
                  you receive. On a bank page, tap Success.
                </Text>
              </Card>
            )}

            <View style={styles.plans}>
              {(Object.keys(PLANS) as Plan[]).map((key) => {
                const option = PLANS[key];
                const selected = plan === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setPlan(key)}
                    style={[styles.plan, selected && styles.planSelected]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${option.label}, ${option.price} per ${option.period}`}>
                    <Text style={[styles.planLabel, selected && styles.planTextSelected]}>{option.label}</Text>
                    <Text style={[styles.planPrice, selected && styles.planTextSelected]}>
                      {option.price}
                      <Text style={styles.planPeriod}> / {option.period}</Text>
                    </Text>
                    <Text style={[styles.planNote, selected && styles.planNoteSelected]}>
                      {option.note ?? ' '}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Button label="Get Premium" onPress={subscribe} loading={busy} />

            <Text style={styles.fineprint}>
              Paid securely through Razorpay. Renews automatically until you cancel. Cancel any time
              here; Premium stays on until the end of the paid period.
            </Text>
          </>
        )}

        <View style={styles.legalRow}>
          {[
            ['Terms', 'terms'],
            ['Privacy', 'privacy'],
            ['Refunds', 'refunds'],
          ].map(([label, doc], i) => (
            <View key={doc} style={styles.legalItem}>
              {i > 0 && <Text style={styles.legalDot}>·</Text>}
              <Pressable onPress={() => router.push(`/legal?doc=${doc}` as Href)} hitSlop={8}>
                <Text style={styles.legalLink}>{label}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  lead: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
  },
  statusCard: {
    gap: Spacing.sm,
  },
  demoCard: {
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  demoCardNumber: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  statusEyebrow: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  statusTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  statusBody: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginBottom: Spacing.xs,
  },
  features: {
    gap: Spacing.md,
  },
  feature: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  featureMark: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.text,
    marginTop: 7,
  },
  featureMarkSoon: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.textMuted,
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  featureTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  featureTitle: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  soon: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  featureBody: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  plans: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  plan: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    gap: 4,
  },
  planSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  planLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  planPrice: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '700',
  },
  planPeriod: {
    fontSize: FontSize.sm,
    fontWeight: '400',
  },
  planTextSelected: {
    color: Colors.accentText,
  },
  planNote: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  planNoteSelected: {
    color: Colors.accentText,
  },
  fineprint: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: -Spacing.sm,
  },
  legalRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  legalItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legalDot: {
    color: Colors.textMuted,
    marginHorizontal: Spacing.sm,
  },
  legalLink: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    textDecorationLine: 'underline',
  },
});
