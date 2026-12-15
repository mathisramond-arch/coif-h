import { NextResponse } from 'next/server';
import { me, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Page Stripe où l'abonné change sa carte ou résilie.
export async function POST() {
  const user = await me();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const { data: p } = await supabaseAdmin().from('profiles').select('stripe_customer_id').eq('id', user.id).single();
  if (!p?.stripe_customer_id) return NextResponse.json({ error: 'Aucun abonnement.' }, { status: 404 });
  const s = await stripe.billingPortal.sessions.create({ customer: p.stripe_customer_id, return_url: `${siteUrl()}/compte` });
  return NextResponse.json({ url: s.url });
}
