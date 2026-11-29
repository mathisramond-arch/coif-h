import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Compte Stripe Connect du barbier : c'est là qu'il reçoit l'argent de ses prestations.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const db = supabaseAdmin();
  const { data: priv } = await db.from('barber_private').select('*').eq('id', user.id).maybeSingle();
  if (!priv) return NextResponse.json({ error: 'Votre candidature doit d’abord être validée.' }, { status: 403 });

  let acct = priv.stripe_account_id as string | null;
  if (!acct) {
    const a = await stripe.accounts.create({
      type: 'express', country: 'FR', email: user.email, business_type: 'individual',
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      metadata: { barber_id: user.id },
    });
    acct = a.id;
    await db.from('barber_private').update({ stripe_account_id: acct }).eq('id', user.id);
  }
  if (priv.charges_enabled) {
    const l = await stripe.accounts.createLoginLink(acct);
    return NextResponse.json({ url: l.url });
  }
  const link = await stripe.accountLinks.create({
    account: acct, type: 'account_onboarding',
    refresh_url: `${siteUrl()}/pro`, return_url: `${siteUrl()}/pro?stripe=retour`,
  });
  return NextResponse.json({ url: link.url });
}
