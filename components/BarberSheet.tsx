'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { eta, km, zoneName } from '@/lib/zones';
import { eur, serviceFee, type Config } from '@/lib/money';
import { type Barber, busyMin, yrs } from '@/lib/types';
import { useZone } from './ZoneContext';
import { Pic } from './Pic';

export function BarberSheet({ initial, config, loggedIn }: { initial: Barber; config: Config; loggedIn: boolean }) {
  const { zone } = useZone();
  const [b, setB] = useState(initial);
  const [pick, setPick] = useState<Set<number>>(new Set());
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('coifh-client');
    if (saved) try { setForm(JSON.parse(saved)); } catch {}
    const sb = supabaseBrowser();
    const ch = sb.channel('b-' + b.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'barbers', filter: `id=eq.${b.id}` },
      (p) => setB(p.new as Barber)).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [b.id]);

  const items = b.services.filter((_, i) => pick.has(i));
  const sub = items.reduce((t, s) => t + s.p, 0), fee = serviceFee(sub, config);
  const inZone = km(b.zone, zone) <= b.radius_km;
  const can = items.length > 0 && b.online && inZone && !busy;

  async function pay(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    localStorage.setItem('coifh-client', JSON.stringify(form));
    const r = await fetch('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ barberId: b.id, items: [...pick], zone, ...form }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) location.href = j.url; else { setErr(j.error || 'Le paiement n’a pas pu démarrer. Réessayez.'); setBusy(false); }
  }

  const n = Math.max(1, b.photos.length);
  return (
    <div className="spread page-sheet">
      <div style={{ position: 'relative' }}>
        <div className="gal">{Array.from({ length: n }, (_, k) => <div key={k}><Pic name={b.display_name} path={b.photos[k]} /></div>)}</div>
      </div>
      <div className="side">
        <div className="row sp">
          <span className="meta">{b.online ? <><span className="dot" />En ligne</> : 'Hors ligne'} · part de {zoneName(b.zone)}, jusqu’à {b.radius_km} km</span>
          <Link className="btn ghost" href="/">Fermer</Link>
        </div>
        <h1 style={{ margin: '22px 0 8px' }}>{b.display_name}</h1>
        <div className="meta">{yrs(b.since_year)}</div>
        <div className="eta" style={{ margin: '18px 0' }}>{eta(b.zone, zone, busyMin(b))}<small> min avant son arrivée chez vous</small></div>
        <div className="tags">{b.styles.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        {b.bio && <p style={{ fontSize: 17 }}>{b.bio}</p>}

        <form className="form" style={{ marginTop: 20 }} onSubmit={pay}>
          <div><h3 style={{ marginBottom: 4 }}>Prestations</h3>
            {b.services.map((s, i) => (
              <label key={i} className="svc">
                <input type="checkbox" checked={pick.has(i)} onChange={() => { const p = new Set(pick); p.has(i) ? p.delete(i) : p.add(i); setPick(p); }} />
                <span>{s.n}<br /><span className="note">{s.d} min</span></span><span className="price">{eur(s.p)}</span>
              </label>
            ))}
          </div>
          {!loggedIn ? (
            <p className="meta">Pour commander, <Link href={`/connexion?next=/barbier/${b.id}`}>connectez-vous</Link> (un lien par email, sans mot de passe).</p>
          ) : <>
            <div className="two">
              <div><label htmlFor="on">Votre prénom</label><input id="on" required autoComplete="given-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label htmlFor="op">Téléphone</label><input id="op" required type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div><label htmlFor="oa">Adresse, étage, code</label><input id="oa" required autoComplete="street-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <div className="note">Quartier : {zoneName(zone)}</div></div>
            <div className="recap">
              {items.length ? <>
                {items.flatMap((s, i) => [<span key={'n' + i}>{s.n}</span>, <span key={'p' + i}>{eur(s.p)}</span>])}
                <span>Frais de service</span><span>{eur(fee)}</span>
                <span className="tot">Total</span><span className="tot">{eur(sub + fee)}</span>
              </> : <><span className="meta">Choisissez une ou plusieurs prestations.</span><span /></>}
            </div>
            {err && <p className="err">{err}</p>}
            <button type="submit" className="acc" disabled={!can}>
              {!b.online ? 'Ce barbier est hors ligne' : !inZone ? 'Hors de sa zone de déplacement' : !items.length ? 'Choisissez une prestation' : busy ? 'Redirection vers le paiement…' : `Payer ${eur(sub + fee)} et commander`}
            </button>
            <p className="note">Paiement sécurisé par Stripe. Si le barbier refuse, vous êtes remboursé en entier.</p>
          </>}
        </form>
      </div>
    </div>
  );
}
