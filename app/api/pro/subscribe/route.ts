import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Abonnement barbier mensuel (Stripe Billing).
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const db = supabaseAdmin();
  const { data: barber } = await db.from('barbers').select('id, display_name').eq('id', user.id).maybeSingle();
  if (!barber) return NextResponse.json({ error: 'Votre candidature doit d’abord être validée.' }, { status: 403 });
  const { data: priv } = await db.from('barber_private').select('*').eq('id', user.id).single();
  const { data: cfg } = await db.from('platform_config').select('sub_price_cents').eq('id', 1).single();

  let customer = priv?.stripe_customer_id as string | null;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email, name: barber.display_name, metadata: { barber_id: user.id } })).id;
    await db.from('barber_private').update({ stripe_customer_id: customer }).eq('id', user.id);
  }
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer,
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: cfg?.sub_price_cents ?? 2500, recurring: { interval: 'month' }, product_data: { name: 'Abonnement barbier coif’h' } } }],
    subscription_data: { metadata: { barber_id: user.id } },
    metadata: { barber_id: user.id },
    success_url: `${siteUrl()}/pro?abo=1`, cancel_url: `${siteUrl()}/pro`,
  });
  return NextResponse.json({ url: session.url });
}
