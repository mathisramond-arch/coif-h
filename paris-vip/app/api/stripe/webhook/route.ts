import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase/server';

// Stripe prévient le site ici quand un abonnement change : c'est ce qui ouvre ou ferme l'accès VIP.
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature') ?? '';
  const raw = await req.text();
  let event: Stripe.Event;
  try { event = stripe.webhooks.constructEvent(raw, sig, process.env.STRIPE_WEBHOOK_SECRET ?? ''); }
  catch { return NextResponse.json({ error: 'Signature invalide' }, { status: 400 }); }

  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const userId = sub.metadata?.user_id;
      if (!userId) break;
      const end = sub.items.data[0]?.current_period_end;
      await supabaseAdmin().from('profiles').update({
        stripe_subscription_id: sub.id,
        sub_status: event.type === 'customer.subscription.deleted' ? 'canceled' : sub.status,
        vip_until: end ? new Date(end * 1000).toISOString() : null,
      }).eq('id', userId);
      break;
    }
  }
  return NextResponse.json({ received: true });
}
