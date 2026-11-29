'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { STYLES, eta, fkm, km, zoneName } from '@/lib/zones';
import { eur } from '@/lib/money';
import { type Barber, busyMin, yrs } from '@/lib/types';
import { useZone } from './ZoneContext';
import { Pic } from './Pic';

export function BarberFeed() {
  const { zone } = useZone();
  const [barbers, setBarbers] = useState<Barber[] | null>(null);
  const [style, setStyle] = useState('');

  useEffect(() => {
    const sb = supabaseBrowser();
    const load = () => sb.from('barbers').select('*').eq('listed', true).eq('online', true).then(({ data }) => setBarbers((data as Barber[]) ?? []));
    load();
    // Mise à jour en direct quand un barbier passe en ligne / hors ligne.
    const ch = sb.channel('feed').on('postgres_changes', { event: '*', schema: 'public', table: 'barbers' }, load).subscribe();
    const t = setInterval(load, 60000);
    return () => { sb.removeChannel(ch); clearInterval(t); };
  }, []);

  const all = useMemo(() => (barbers ?? [])
    .filter((b) => km(b.zone, zone) <= b.radius_km)
    .map((b) => ({ b, eta: eta(b.zone, zone, busyMin(b)) }))
    .sort((a, b) => a.eta - b.eta), [barbers, zone]);
  const list = all.filter((x) => !style || x.b.styles.includes(style));
  const top = all[0];
  const minP = (b: Barber) => Math.min(...b.services.map((s) => s.p));

  return (
    <section>
      <div className="hero">
        <div className="ph">{top ? <Pic name={top.b.display_name} path={top.b.photos[0]} /> : <div className="mono"><span>h</span></div>}</div>
        <div className="wrap">
          <div className="who">{top ? `${top.b.display_name} · en ligne à ${fkm(km(top.b.zone, zone))} km` : ''}</div>
          <h1>Votre barbier,<br /><i className="it">chez vous</i>, ce soir.</h1>
          <p>Des barbiers vérifiés se déplacent à domicile autour de Lyon. Choisissez celui qui est en ligne, payez ici, suivez son arrivée.</p>
          <div className="row">
            <a className="btn acc" href="#liste">Voir les barbiers en ligne</a>
            <span className="meta" style={{ color: '#d8d0c4' }}>
              {barbers === null ? '' : top ? `Le plus proche arrive en ${top.eta} min environ` : `Personne en ligne près de ${zoneName(zone)} pour l’instant`}
            </span>
          </div>
        </div>
      </div>
      <div className="wrap" id="liste">
        <div className="chips">
          {['', ...STYLES].map((s) => (
            <button key={s || 'tous'} className="chip" aria-pressed={style === s} onClick={() => setStyle(s)}>{s || 'Tous'}</button>
          ))}
        </div>
        <div className="row sp" style={{ marginTop: 14 }}>
          <h2>{list.length ? `${list.length} barbier${list.length > 1 ? 's' : ''} en ligne près de ${zoneName(zone)}` : 'Barbiers en ligne'}</h2>
        </div>
        <div className="grid">
          {barbers === null ? <p className="meta">Chargement…</p> : list.length ? list.map(({ b, eta }) => (
            <Link key={b.id} className="card" href={`/barbier/${b.id}`} style={{ textDecoration: 'none' }}>
              <div className="ph4"><Pic name={b.display_name} path={b.photos[0]} /><span className="pill"><span className="dot" />{eta} min</span></div>
              <div className="row sp"><h3>{b.display_name}</h3><span className="price">dès {b.services.length ? eur(minP(b)) : '–'}</span></div>
              <div className="meta">{yrs(b.since_year)} · à {fkm(km(b.zone, zone))} km</div>
              <div className="tags">{b.styles.slice(0, 3).map((s) => <span key={s} className="tag">{s}</span>)}</div>
            </Link>
          )) : (
            <div className="empty">{style
              ? 'Aucun barbier en ligne ne propose ce style près de chez vous. Essayez un autre style.'
              : `Aucun barbier en ligne ne se déplace jusqu’à ${zoneName(zone)} en ce moment. Essayez un quartier voisin ou revenez plus tard.`}</div>
          )}
        </div>
      </div>
    </section>
  );
}
