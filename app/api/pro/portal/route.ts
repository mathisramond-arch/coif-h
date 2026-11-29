import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Page Stripe où le barbier change sa carte ou résilie son abonnement.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const { data: priv } = await supabaseAdmin().from('barber_private').select('stripe_customer_id').eq('id', user.id).single();
  if (!priv?.stripe_customer_id) return NextResponse.json({ error: 'Aucun abonnement.' }, { status: 404 });
  const s = await stripe.billingPortal.sessions.create({ customer: priv.stripe_customer_id, return_url: `${siteUrl()}/pro` });
  return NextResponse.json({ url: s.url });
}
