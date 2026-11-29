import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';
import { serviceFee, DEFAULT_CONFIG, type Config } from '@/lib/money';
import { eta, isZone, km } from '@/lib/zones';
import { type Barber, busyMin } from '@/lib/types';

const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

// Crée la commande puis la page de paiement Stripe. Les prix sont recalculés ici, jamais pris du navigateur.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Connectez-vous pour commander.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });

  const name = clean(body.name, 60), phone = clean(body.phone, 30), address = clean(body.address, 200), zone = clean(body.zone, 30);
  if (!name || !phone || !address || !isZone(zone)) return NextResponse.json({ error: 'Remplissez prénom, téléphone et adresse.' }, { status: 400 });

  const db = supabaseAdmin();
  const { data: b } = await db.from('barbers').select('*').eq('id', body.barberId).maybeSingle<Barber>();
  if (!b || !b.listed || !b.online) return NextResponse.json({ error: 'Ce barbier n’est plus disponible.' }, { status: 409 });
  if (km(b.zone, zone) > b.radius_km) return NextResponse.json({ error: 'Vous êtes hors de sa zone de déplacement.' }, { status: 409 });
  const { data: priv } = await db.from('barber_private').select('stripe_account_id, charges_enabled').eq('id', b.id).single();
  if (!priv?.stripe_account_id || !priv.charges_enabled) return NextResponse.json({ error: 'Ce barbier ne peut pas encore recevoir de paiements.' }, { status: 409 });

  const idx: number[] = Array.isArray(body.items) ? [...new Set<number>(body.items.map(Number))] : [];
  const items = idx.map((i) => b.services[i]).filter(Boolean);
  if (!items.length) return NextResponse.json({ error: 'Choisissez une prestation.' }, { status: 400 });

  const { data: cfg } = await db.from('platform_config').select('*').eq('id', 1).single<Config>();
  const subtotal = items.reduce((t, s) => t + s.p, 0);
  const fee = serviceFee(subtotal, cfg ?? DEFAULT_CONFIG);
  const duration = items.reduce((t, s) => t + (s.d || 0), 0);

  const { data: order, error } = await db.from('orders').insert({
    client_id: user.id, barber_id: b.id, barber_name: b.display_name, client_name: name, phone, address, zone,
    items, subtotal_cents: subtotal, fee_cents: fee, total_cents: subtotal + fee, duration_min: duration,
    eta_min: eta(b.zone, zone, busyMin(b)),
  }).select('id').single();
  if (error || !order) return NextResponse.json({ error: 'Impossible de créer la commande.' }, { status: 500 });

  // Paiement : le barbier reçoit le prix des prestations, coif'h garde les frais de service.
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    line_items: [
      ...items.map((s) => ({ quantity: 1, price_data: { currency: 'eur', unit_amount: s.p, product_data: { name: `${s.n} · ${b.display_name}` } } })),
      { quantity: 1, price_data: { currency: 'eur', unit_amount: fee, product_data: { name: 'Frais de service coif’h' } } },
    ],
    payment_intent_data: { application_fee_amount: fee, transfer_data: { destination: priv.stripe_account_id }, metadata: { order_id: order.id } },
    metadata: { order_id: order.id },
    success_url: `${siteUrl()}/commandes?paye=1`,
    cancel_url: `${siteUrl()}/barbier/${b.id}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
  });
  await db.from('orders').update({ stripe_session_id: session.id }).eq('id', order.id);
  return NextResponse.json({ url: session.url });
}
