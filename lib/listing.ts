import 'server-only';
import { supabaseAdmin } from './supabase/server';

/** Un barbier apparaît aux clients si son abonnement est actif ET son compte de paiement Stripe est prêt. */
export async function refreshListed(barberId: string) {
  const db = supabaseAdmin();
  const { data: p } = await db.from('barber_private').select('*').eq('id', barberId).single();
  const subOk = !!p && ['active', 'trialing'].includes(p.subscription_status ?? '');
  const listed = subOk && !!p?.charges_enabled;
  await db.from('barbers').update(listed ? { listed } : { listed, online: false }).eq('id', barberId);
  return listed;
}

/** Vérifie directement chez Stripe si le compte bancaire du barbier est prêt (au cas où le webhook n'est pas encore arrivé). */
export async function syncStripeAccount(barberId: string, accountId: string) {
  const { stripe } = await import('./stripe');
  try {
    const a = await stripe.accounts.retrieve(accountId);
    await supabaseAdmin().from('barber_private').update({ charges_enabled: !!a.charges_enabled }).eq('id', barberId);
    await refreshListed(barberId);
    return !!a.charges_enabled;
  } catch { return false; }
}
