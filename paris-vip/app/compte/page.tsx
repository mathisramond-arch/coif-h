import { redirect } from 'next/navigation';
import { me } from '@/lib/supabase/server';
import { SubscribeButton, PortalButton } from '@/components/Buttons';
import { PRICE_LABEL } from '@/lib/site';

export const dynamic = 'force-dynamic';
const fmt = (d: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(d));

export default async function Compte({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const user = await me();
  if (!user) redirect('/connexion?next=/compte');
  const { ok } = await searchParams;
  return (
    <section className="sec"><div className="wrap" style={{ maxWidth: 620 }}>
      <h1 style={{ fontSize: 'clamp(36px,5vw,56px)' }}>Mon compte</h1>
      <p className="meta">{user.email}</p>
      {user.isVip ? (
        <div className="box">
          <div className="row"><span className="badge vip">VIP</span><b>Ton accès est actif.</b></div>
          {user.vipUntil && <p className="meta" style={{ margin: 0 }}>Prochain renouvellement (ou fin d’accès si tu as résilié) : {fmt(user.vipUntil)}.</p>}
          <div className="row"><a className="btn gold" href="/#jour">Voir les paris du jour</a><PortalButton /></div>
        </div>
      ) : ok ? (
        <div className="box"><b className="ok">Paiement reçu, merci !</b><p className="meta" style={{ margin: 0 }}>Ton accès s’active dans quelques secondes. Recharge la page si besoin.</p></div>
      ) : (
        <div className="price" style={{ marginTop: 20 }}>
          <div className="amt">{PRICE_LABEL} <small>/ mois</small></div>
          <p className="meta" style={{ margin: 0 }}>Le Safe et le Fun du jour, tous les jours. Sans engagement. Paiement sécurisé par Stripe.</p>
          {user.status === 'past_due' && <p className="err" style={{ margin: 0 }}>Ton dernier paiement a échoué : mets à jour ta carte.</p>}
          <SubscribeButton label={`M’abonner pour ${PRICE_LABEL} / mois`} />
          {user.hasCustomer && <PortalButton />}
        </div>
      )}
    </div></section>
  );
}
