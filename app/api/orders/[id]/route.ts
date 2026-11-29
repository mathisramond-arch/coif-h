import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe';
import type { Order, OrderStatus } from '@/lib/types';

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { acceptee: 'en_route', en_route: 'sur_place', sur_place: 'terminee' };

async function refund(o: Order & { stripe_payment_intent: string | null }) {
  if (!o.stripe_payment_intent || o.refunded) return;
  // Rembourse le client en entier, y compris les frais de service, et reprend l'argent versé au barbier.
  await stripe.refunds.create({ payment_intent: o.stripe_payment_intent, refund_application_fee: true, reverse_transfer: true });
}

// Actions sur une commande : client (annuler) ou barbier (accepter, refuser, étape suivante).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const { action, eta } = await req.json().catch(() => ({}));
  const db = supabaseAdmin();
  const { data: o } = await db.from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });

  const isClient = o.client_id === user.id, isBarber = o.barber_id === user.id;
  let patch: Record<string, unknown> | null = null;

  if (action === 'cancel' && isClient && o.status === 'en_attente') {
    await refund(o); patch = { status: 'annulee', refunded: true };
  } else if (action === 'refuse' && isBarber && o.status === 'en_attente') {
    await refund(o); patch = { status: 'refusee', refunded: true };
  } else if (action === 'accept' && isBarber && o.status === 'en_attente') {
    const m = Math.min(120, Math.max(5, Number(eta) || o.eta_min));
    const arrive = new Date(Date.now() + m * 60000);
    patch = { status: 'acceptee', eta_min: m, arrive_at: arrive.toISOString() };
    await db.from('barbers').update({ busy_until: new Date(arrive.getTime() + o.duration_min * 60000).toISOString() }).eq('id', user.id);
  } else if (action === 'next' && isBarber && NEXT[o.status as OrderStatus]) {
    const to = NEXT[o.status as OrderStatus]!;
    patch = { status: to };
    if (to === 'sur_place') {
      patch.arrive_at = new Date().toISOString();
      await db.from('barbers').update({ busy_until: new Date(Date.now() + o.duration_min * 60000).toISOString() }).eq('id', user.id);
    }
    if (to === 'terminee') {
      patch.done_at = new Date().toISOString();
      await db.from('barbers').update({ busy_until: null }).eq('id', user.id);
    }
  }
  if (!patch) return NextResponse.json({ error: 'Action impossible pour cette commande.' }, { status: 409 });
  await db.from('orders').update(patch).eq('id', id);
  return NextResponse.json({ ok: true });
}
