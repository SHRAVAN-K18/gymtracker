// Legal documents shown in the app (Premium tab, sign-up) and exported for the
// website by scripts/export-legal.js.
//
// DRAFT. Fill in the details below, then have a lawyer review the text before
// you start charging. While any detail still starts with "[", the app shows a
// "draft" notice above each document.

export const LEGAL_DETAILS = {
  APP: 'GymTracker',
  OWNER: '[Your full legal name or registered business name]',
  ADDRESS: '[Your postal address]',
  EMAIL: '[Support email address]',
  GRIEVANCE_OFFICER: '[Name of the person handling complaints, usually you]',
  CITY: '[City, State], India',
  EFFECTIVE_DATE: '[Date these terms take effect]',
  MONTHLY_PRICE: '₹99',
  YEARLY_PRICE: '₹799',
};

export type LegalDoc = 'terms' | 'privacy' | 'refunds';

export const LEGAL_TITLES: Record<LegalDoc, string> = {
  terms: 'Terms & Conditions',
  privacy: 'Privacy Policy',
  refunds: 'Refunds & Cancellation',
};

// Simple markdown: "## " headings, "- " bullets, blank lines between paragraphs.
// {{KEY}} is replaced with LEGAL_DETAILS[KEY].
const TERMS = `
Effective date: {{EFFECTIVE_DATE}}

These Terms & Conditions ("Terms") are an agreement between you and {{OWNER}} ("we", "us"), who operates {{APP}} (the "App"). By creating an account or using the App you agree to these Terms. If you do not agree, do not use the App.

## 1. Who can use the App
- You must be at least 18 years old, or use the App with the consent and supervision of a parent or legal guardian.
- You must give accurate information when you sign up and keep your password secret. You are responsible for activity on your account.

## 2. Health and safety
- The App is a tool for logging workouts. It does not give medical, health or fitness advice.
- Talk to a doctor before starting or changing an exercise programme, especially if you have a medical condition or injury.
- You exercise at your own risk. We are not responsible for any injury or health problem related to your training.

## 3. Your content
- Your workouts, measurements, photos and other data you add remain yours.
- You allow us to store and process them only to run the App for you, as described in our Privacy Policy.
- Do not upload anything unlawful, offensive, or that you do not have the right to share.

## 4. Premium subscription
- Some features are available only with a paid Premium subscription. Current prices: {{MONTHLY_PRICE}} per month or {{YEARLY_PRICE}} per year, in Indian Rupees, including applicable taxes unless stated otherwise at checkout.
- Payments are processed by Razorpay. We do not see or store your card, UPI or bank details.
- Your subscription renews automatically at the end of each billing period, and you authorise the recurring charge, until you cancel.
- You can cancel any time in the Premium tab. Cancellation stops future charges; Premium stays active until the end of the period you have already paid for.
- Refunds are covered by our Refunds & Cancellation policy.
- We may change prices. Any change applies from your next billing period, and we will tell you in advance so you can cancel first.
- We may add, change or remove Premium features. If we remove a major feature, you may cancel, and we will consider a pro-rata refund for the unused period.

## 5. Acceptable use
You agree not to:
- try to access other users' data, or interfere with or overload the App or its servers;
- copy, modify, reverse engineer or resell the App, except where the law allows;
- use the App for anything unlawful.

## 6. Ending your account
- You can stop using the App at any time, and delete your account in the App (Profile → Delete account) or by emailing {{EMAIL}}.
- We may suspend or close accounts that break these Terms. If we close your account without a breach on your part, we will refund any unused part of a paid period.

## 7. Disclaimers and liability
- The App is provided "as is". We work to keep it running and your data safe, but we cannot promise it will always be available or error-free.
- To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability to you is limited to the amount you paid us in the 12 months before the claim.
- Nothing in these Terms limits rights you have under consumer protection law.

## 8. Changes to these Terms
We may update these Terms. We will show the new effective date and, for significant changes, notify you in the App. Continuing to use the App after a change means you accept it.

## 9. Governing law
These Terms are governed by the laws of India. Courts in {{CITY}} have jurisdiction over any dispute.

## 10. Contact and grievances
{{OWNER}}
{{ADDRESS}}
Email: {{EMAIL}}
Grievance officer: {{GRIEVANCE_OFFICER}}, reachable at the email above. We aim to acknowledge complaints within 48 hours and resolve them within 30 days.
`;

const PRIVACY = `
Effective date: {{EFFECTIVE_DATE}}

This policy explains what personal data {{OWNER}} ("we") collects through {{APP}}, why, and the choices you have. We wrote it to match what the App actually does.

## What we collect
- Account: your email address and password. The password is stored only in hashed form by our authentication provider; we cannot read it.
- Profile: your name, and optionally a profile photo, height, weight and fitness goal.
- Training data: workouts, sets, reps, weights, workout templates, custom exercises and body-weight entries you log.
- Subscription: your plan, its status and renewal dates, and the Razorpay subscription ID. Card, UPI and bank details go directly to Razorpay and never reach us.
- App updates: when the App checks for updates, our update service receives basic technical information such as the app version and platform.

We do not use advertising, we do not use third-party analytics or tracking, and we do not sell your data.

## Why we use it
- To provide the App: store your training history and show your progress.
- To manage your Premium subscription and payments.
- To keep the App secure and fix problems.
- To contact you about your account, payments or important changes.

## Who processes it for us
- Supabase: hosts our database, sign-in, file storage and server functions.
- Razorpay: processes subscription payments.
- Expo: delivers app updates.

They handle data only on our instructions, to provide these services. We may also disclose data if the law requires it.

## Who can see your data
Your data is private to your account. Database rules block other users from reading it.

## How long we keep it
We keep your data while your account exists. When you delete your account we delete your profile, training data and photos. We keep payment records for as long as tax and accounting law requires.

## Your rights
You can:
- see and correct most of your data in the App;
- ask for a copy of your data;
- ask us to delete your account and data;
- withdraw consent by deleting your account;
- complain to our grievance officer, and if unresolved, to the Data Protection Board of India.

Email {{EMAIL}} for any of these. We will respond within 30 days.

## Security
Data is sent over encrypted connections and protected by access rules so each user can reach only their own records. No system is perfectly secure, but we will tell you without undue delay if a breach affects your data.

## Children
The App is meant for people aged 18 and over. Younger users may use it only with verifiable consent from a parent or guardian. If you believe a child has given us data without that consent, contact us and we will delete it.

## Changes
We will post any update here with a new effective date, and tell you in the App about significant changes.

## Contact
{{OWNER}}, {{ADDRESS}}
Email: {{EMAIL}}
Grievance officer: {{GRIEVANCE_OFFICER}}
`;

const REFUNDS = `
Effective date: {{EFFECTIVE_DATE}}

This policy covers {{APP}} Premium subscriptions sold by {{OWNER}}.

## Cancelling
- Cancel any time in the App: Premium tab → Cancel subscription.
- You will not be charged again. Premium stays active until the end of the billing period you have already paid for.
- You can also cancel the recurring payment mandate from your UPI app or bank, or by emailing {{EMAIL}}.

## Refunds
Subscription payments are generally not refundable for a partly used billing period. We will give a full refund when:
- you were charged more than once for the same period;
- you were charged after you had cancelled;
- Premium did not work because of a fault on our side that we could not fix within 7 days;
- you ask within 48 hours of your very first Premium payment.

## How to ask for a refund
Email {{EMAIL}} from the address on your account, within 7 days of the charge, with the date and amount. We reply within 2 business days. Approved refunds go back to the original payment method through Razorpay, and usually arrive within 5 to 7 business days, depending on your bank.

## Contact
{{OWNER}}, {{ADDRESS}}
Email: {{EMAIL}}
`;

const DOCS: Record<LegalDoc, string> = { terms: TERMS, privacy: PRIVACY, refunds: REFUNDS };

export function legalText(doc: LegalDoc) {
  return DOCS[doc]
    .trim()
    .replace(/\{\{(\w+)\}\}/g, (_, key: keyof typeof LEGAL_DETAILS) => LEGAL_DETAILS[key] ?? `{{${key}}}`);
}

export const legalIsDraft = Object.values(LEGAL_DETAILS).some((value) => value.startsWith('['));
