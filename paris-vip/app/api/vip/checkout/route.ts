import { NextResponse } from 'next/server';
import { me, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';
import { PRICE_CENTS, SITE_NAME } from '@/lib/site';

// Abonnement VIP mensuel (Stripe Billing).
export async function POST() {
  const user = await me();
  if (!user) return NextResponse.json({ error: 'Connecte-toi d’abord.' }, { status: 401 });
  if (user.isVip) return NextResponse.json({ error: 'Tu es déjà VIP.' }, { status: 409 });
  const db = supabaseAdmin();
  const { data: p } = await db.from('profiles').select('stripe_customer_id').eq('id', user.id).single();

  let customer = p?.stripe_customer_id as string | null;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email, metadata: { user_id: user.id } })).id;
    await db.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id);
  }
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer,
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: PRICE_CENTS, recurring: { interval: 'month' }, product_data: { name: `${SITE_NAME} : abonnement mensuel` } } }],
    subscription_data: { metadata: { user_id: user.id } },
    metadata: { user_id: user.id },
    success_url: `${siteUrl()}/compte?ok=1`, cancel_url: `${siteUrl()}/compte`,
  });
  return NextResponse.json({ url: session.url });
}
