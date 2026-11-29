import { redirect } from 'next/navigation';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { DEFAULT_CONFIG, eur, type Config } from '@/lib/money';
import type { Barber } from '@/lib/types';
import { ApplicationForm } from '@/components/pro/ApplicationForm';
import { Personal } from '@/components/pro/Personal';
import { ProDashboard } from '@/components/pro/ProDashboard';
import { PostButton } from '@/components/pro/PostButton';
import { syncStripeAccount } from '@/lib/listing';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await currentUser();
  if (!user) redirect('/connexion?next=/pro');
  const sp = await searchParams;
  const sb = await supabaseServer();
  const [{ data: app }, { data: barber }, { data: priv }, { data: cfg }] = await Promise.all([
    sb.from('barber_applications').select('*').eq('id', user.id).maybeSingle(),
    sb.from('barbers').select('*').eq('id', user.id).maybeSingle(),
    sb.from('barber_private').select('*').eq('id', user.id).maybeSingle(),
    sb.from('platform_config').select('*').eq('id', 1).maybeSingle(),
  ]);
  if (priv?.stripe_account_id && !priv.charges_enabled) priv.charges_enabled = await syncStripeAccount(user.id, priv.stripe_account_id);
  const price = eur(((cfg as Config) ?? DEFAULT_CONFIG).sub_price_cents);

  let body: React.ReactNode;
  if (!app) {
    body = <>
      <h1>Rejoindre <i className="it">coif’h</i></h1>
      <p className="meta" style={{ maxWidth: '60ch', fontSize: 17 }}>coif’h travaille avec des barbiers sélectionnés. Envoyez votre candidature : nous la vérifions, puis vous activez votre abonnement de {price} par mois pour apparaître auprès des clients.</p>
      <ApplicationForm userId={user.id} email={user.email ?? ''} />
    </>;
  } else if (app.status === 'en_attente') {
    body = <>
      <h1>Candidature <i className="it">envoyée</i></h1>
      <p className="meta" style={{ fontSize: 17, maxWidth: '60ch' }}>Merci {app.first_name}. Votre candidature du {new Date(app.created_at).toLocaleDateString('fr-FR')} est en cours d’examen. Vous pourrez activer votre abonnement dès qu’elle sera validée.</p>
      <Personal a={app} />
    </>;
  } else if (app.status === 'refusee' || !barber) {
    body = <><h1>Candidature <i className="it">non retenue</i></h1><p className="meta" style={{ fontSize: 17 }}>{app.reason || 'Votre candidature n’a pas été retenue pour le moment.'}</p></>;
  } else if (!['active', 'trialing'].includes(priv?.subscription_status ?? '')) {
    body = <>
      <h1>Candidature <i className="it">validée</i></h1>
      <p className="meta" style={{ fontSize: 17, maxWidth: '60ch' }}>Bienvenue {app.first_name}. Activez votre abonnement pour apparaître dans le fil des clients et recevoir des commandes. Vous recevez le prix de vos prestations en entier, les frais de service sont payés par le client.</p>
      {sp.abo === '1' && <p className="meta">Paiement reçu, activation en cours… rechargez la page dans quelques secondes.</p>}
      <div className="recap" style={{ maxWidth: 560 }}><span>Abonnement coif’h, sans engagement</span><span>{price} / mois</span></div>
      <PostButton url="/api/pro/subscribe" label={`Payer ${price} et activer`} />
    </>;
  } else if (!priv?.charges_enabled) {
    body = <>
      <h1>Dernière <i className="it">étape</i></h1>
      <p className="meta" style={{ fontSize: 17, maxWidth: '60ch' }}>Votre abonnement est actif. Renseignez maintenant le compte bancaire où vous recevrez l’argent de vos prestations. C’est géré par Stripe, notre partenaire de paiement, et cela prend environ 5 minutes.</p>
      {sp.stripe === 'retour' && <p className="meta">Si vous venez de terminer, la vérification par Stripe peut prendre quelques minutes. Rechargez la page.</p>}
      <PostButton url="/api/pro/connect" label="Renseigner mon compte bancaire" />
    </>;
  } else {
    body = <ProDashboard barber={barber as Barber} app={app} renews={priv.current_period_end} price={price} />;
  }
  return <section className="wrap sec">{body}</section>;
}
