import Link from 'next/link';
import { me, supabaseServer } from '@/lib/supabase/server';
import { TipCard, LockedCard } from '@/components/TipCard';
import { History } from '@/components/History';
import { PRICE_LABEL, fmtDay, parisToday, stats, type Teaser, type Tip } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await me();
  const sb = await supabaseServer();
  const today = parisToday();
  const access = !!user && (user.isVip || user.isAdmin);

  const [{ data: upcoming }, { data: teasers }, { data: past }] = await Promise.all([
    access ? sb.from('tips').select('*').gte('day', today).order('day').order('kind', { ascending: false }) : Promise.resolve({ data: [] }),
    access ? Promise.resolve({ data: [] }) : sb.rpc('teasers'),
    sb.from('tips').select('*').lt('day', today).order('day', { ascending: false }).limit(500),
  ]);
  const tips = (upcoming ?? []) as Tip[];
  const locked = (teasers ?? []) as Teaser[];
  const history = (past ?? []) as Tip[];
  const s = stats(history);
  const days = [...new Set((access ? tips : locked).map((t) => t.day))];

  const cta = user
    ? <Link className="btn gold" href="/compte">Débloquer pour {PRICE_LABEL}</Link>
    : <Link className="btn gold" href="/connexion?next=/compte">Débloquer pour {PRICE_LABEL}</Link>;

  return (
    <>
      <section className="hero"><div className="wrap">
        <span className="kicker">Accès VIP · {PRICE_LABEL} / mois</span>
        <h1>Chaque jour,<br />un <span style={{ color: 'var(--safe)' }}>Safe</span> et un <span style={{ color: 'var(--fun)' }}>Fun</span>.</h1>
        <p>Le <b>Safe</b> : une cote prudente pour avancer tranquillement. Le <b>Fun</b> : une plus grosse cote pour le frisson. Deux pronostics analysés, publiés ici tous les jours.</p>
        <div className="row">
          {access ? <a className="btn gold" href="#jour">Voir les paris du jour</a> : cta}
          <a className="btn ghost" href="#bilan">Voir le bilan</a>
        </div>
      </div></section>

      <section className="sec" id="jour"><div className="wrap">
        <h2>Paris du jour</h2>
        <p className="meta">{fmtDay(today)}</p>
        {days.length === 0 && <div className="box"><p className="meta" style={{ margin: 0 }}>Les paris du jour arrivent très vite. Reviens un peu plus tard.</p></div>}
        {days.map((d) => (
          <div key={d}>
            {d !== today && <h3 style={{ marginTop: 28 }}>{fmtDay(d)}</h3>}
            <div className="tips">
              {access
                ? tips.filter((t) => t.day === d).map((t) => <TipCard key={t.id} t={t} />)
                : locked.filter((t) => t.day === d).map((t) => <LockedCard key={t.id} t={t} cta={cta} />)}
            </div>
          </div>
        ))}
      </div></section>

      <section className="sec" id="bilan"><div className="wrap">
        <h2>Le bilan, en toute transparence</h2>
        <p className="meta">Tous les paris passés restent visibles, gagnés comme perdus. Calcul pour une mise de 1 unité par pari.</p>
        <div className="stats">
          <div><div className="note">Paris joués</div><div className="stat">{s.count}</div></div>
          <div><div className="note">Réussite</div><div className="stat">{s.rate === null ? '–' : `${s.rate} %`}</div></div>
          <div><div className="note">Bénéfice</div><div className={`stat ${s.profit > 0 ? 'pos' : s.profit < 0 ? 'neg' : ''}`}>{s.profit > 0 ? '+' : ''}{s.profit.toFixed(2).replace('.', ',')} u</div></div>
          <div><div className="note">ROI</div><div className={`stat ${(s.roi ?? 0) > 0 ? 'pos' : (s.roi ?? 0) < 0 ? 'neg' : ''}`}>{s.roi === null ? '–' : `${s.roi > 0 ? '+' : ''}${s.roi} %`}</div></div>
        </div>
        <History tips={history.slice(0, 60)} />
      </div></section>

      {!access && (
        <section className="sec"><div className="wrap two">
          <div>
            <h2>Devenir <span className="gold">VIP</span></h2>
            <p className="meta" style={{ fontSize: 17 }}>Un seul abonnement, tout est inclus. Pas d’engagement : tu arrêtes quand tu veux depuis ton compte.</p>
          </div>
          <div className="price">
            <div className="amt">{PRICE_LABEL} <small>/ mois</small></div>
            <ul className="list">
              <li>Le Safe du jour, tous les jours</li>
              <li>Le Fun du jour, tous les jours</li>
              <li>L’analyse derrière chaque pari</li>
              <li>Résiliable en un clic</li>
            </ul>
            {cta}
          </div>
        </div></section>
      )}

      <section className="sec"><div className="wrap" style={{ maxWidth: 760 }}>
        <h2>Questions fréquentes</h2>
        <details><summary>À quelle heure sont publiés les paris ?</summary><p>Chaque jour, avant les premiers matchs. Ils apparaissent ici dès qu’ils sont prêts.</p></details>
        <details><summary>C’est quoi la différence entre Safe et Fun ?</summary><p>Le Safe vise une cote basse avec une forte probabilité de réussite. Le Fun vise une cote plus élevée : plus risqué, mais un gain plus important s’il passe.</p></details>
        <details><summary>Comment je résilie ?</summary><p>Depuis « Mon compte », bouton « Gérer ma carte ou résilier ». Ton accès reste ouvert jusqu’à la fin du mois payé.</p></details>
        <details><summary>Est-ce que je suis sûr de gagner ?</summary><p>Non. Aucun pronostic n’est garanti. Mise uniquement ce que tu peux te permettre de perdre.</p></details>
      </div></section>
    </>
  );
}
