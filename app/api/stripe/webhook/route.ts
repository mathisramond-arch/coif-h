import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase/server';
import { refreshListed } from '@/lib/listing';

// Stripe prévient le site ici quand un paiement ou un abonnement change.
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature') ?? '';
  const raw = await req.text();
  let event: Stripe.Event | null = null;
  for (const secret of [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter(Boolean) as string[]) {
    try { event = stripe.webhooks.constructEvent(raw, sig, secret); break; } catch { /* essaie le secret suivant */ }
  }
  if (!event) return NextResponse.json({ error: 'Signature invalide' }, { status: 400 });
  const db = supabaseAdmin();

  switch (event.type) {
    case 'checkout.session.completed': {
      const s = event.data.object;
      if (s.mode === 'payment' && s.metadata?.order_id && s.payment_status === 'paid') {
        await db.from('orders').update({ status: 'en_attente', stripe_payment_intent: String(s.payment_intent) })
          .eq('id', s.metadata.order_id).eq('status', 'a_payer');
      }
      break;
    }
    case 'checkout.session.expired': {
      const s = event.data.object;
      if (s.metadata?.order_id) await db.from('orders').update({ status: 'annulee' }).eq('id', s.metadata.order_id).eq('status', 'a_payer');
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const barberId = sub.metadata?.barber_id;
      if (!barberId) break;
      const end = sub.items.data[0]?.current_period_end;
      await db.from('barber_private').update({
        stripe_subscription_id: sub.id,
        subscription_status: event.type === 'customer.subscription.deleted' ? 'canceled' : sub.status,
        current_period_end: end ? new Date(end * 1000).toISOString() : null,
      }).eq('id', barberId);
      await refreshListed(barberId);
      break;
    }
    case 'invoice.paid': {
      const inv = event.data.object;
      if (!inv.amount_paid) break;
      const { data: p } = await db.from('barber_private').select('id').eq('stripe_customer_id', String(inv.customer)).maybeSingle();
      await db.from('subscription_payments').upsert({ id: inv.id, barber_id: p?.id ?? null, amount_cents: inv.amount_paid, paid_at: new Date(inv.created * 1000).toISOString() });
      break;
    }
    case 'account.updated': {
      const a = event.data.object;
      const { data: p } = await db.from('barber_private').select('id').eq('stripe_account_id', a.id).maybeSingle();
      if (p) { await db.from('barber_private').update({ charges_enabled: !!a.charges_enabled }).eq('id', p.id); await refreshListed(p.id); }
      break;
    }
  }
  return NextResponse.json({ received: true });
}
