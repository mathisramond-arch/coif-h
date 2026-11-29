'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { eur } from '@/lib/money';
import { zoneName } from '@/lib/zones';
import { type Barber, type Order } from '@/lib/types';
import { useOrders, orderAction } from '../useOrders';
import { WorkFields, checkWork, cleanWork, type Work } from './WorkFields';
import { Personal } from './Personal';
import { PostButton } from './PostButton';
import { toast } from '../Toast';

const ftime = (t: string) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const NEXT: Record<string, string> = { acceptee: 'Je pars', en_route: 'Je suis arrivé', sur_place: 'Prestation terminée' };

function ProOrder({ o, reload }: { o: Order; reload: () => void }) {
  const [eta, setEta] = useState(Math.min(90, Math.ceil((o.eta_min || 20) / 5) * 5));
  const pending = o.status === 'en_attente';
  const act = async (a: string, x = {}) => { if (await orderAction(o.id, a, x)) reload(); };
  return (
    <div className={`box ${pending ? 'new' : ''}`}>
      <div className="row sp"><b style={{ fontSize: 18 }}>{o.client_name} · {zoneName(o.zone)}</b>
        <span className={`badge ${pending ? 'acc' : 'ok'}`}>{pending ? 'Nouvelle commande' : o.status.replace('_', ' ')}</span></div>
      <div>{o.items.map((s) => s.n).join(', ')} · <b>{eur(o.subtotal_cents)} pour vous</b> · {o.duration_min} min</div>
      <div className="meta">{o.address} · <a href={`tel:${o.phone}`}>{o.phone}</a>{o.arrive_at && o.status !== 'sur_place' ? ' · arrivée annoncée vers ' + ftime(o.arrive_at) : ''}</div>
      {pending ? (
        <div className="row">
          <label htmlFor={'eta' + o.id} style={{ margin: 0 }}>Arrivée dans</label>
          <select id={'eta' + o.id} style={{ width: 'auto' }} value={eta} onChange={(e) => setEta(+e.target.value)}>
            {[10, 15, 20, 25, 30, 40, 50, 60, 75, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
          <button className="acc" onClick={() => act('accept', { eta })}>Accepter</button>
          <button className="ghost" onClick={() => act('refuse')}>Refuser</button>
        </div>
      ) : NEXT[o.status] ? <div><button onClick={() => act('next')}>{NEXT[o.status]}</button></div> : null}
    </div>
  );
}

export function ProDashboard({ barber, app, renews, price }: { barber: Barber; app: Parameters<typeof Personal>[0]['a']; renews: string | null; price: string }) {
  const [b, setB] = useState(barber);
  const [editing, setEditing] = useState(false);
  const [w, setW] = useState<Work>({ photos: b.photos, styles: b.styles, zone: b.zone, radius_km: b.radius_km, services: b.services, bio: b.bio });
  const { orders, reload } = useOrders('barber_id', b.id);

  // Prévient le barbier par un son quand une nouvelle commande arrive.
  const pendingCount = orders?.filter((o) => o.status === 'en_attente').length ?? 0;
  useEffect(() => {
    if (pendingCount > 0) try { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + 0.25); } catch {}
  }, [pendingCount]);

  async function toggle() {
    const { data, error } = await supabaseBrowser().from('barbers').update({ online: !b.online }).eq('id', b.id).select().single();
    if (error) toast('Impossible de changer votre statut.'); else setB(data as Barber);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = checkWork(w); if (bad) return toast(bad);
    const { data, error } = await supabaseBrowser().from('barbers').update(cleanWork(w)).eq('id', b.id).select().single();
    if (error) return toast('Échec de l’enregistrement, réessayez.');
    setB(data as Barber); setEditing(false); toast('Profil enregistré.');
  }

  if (editing) return (
    <><h2>Mon profil</h2>
      <form className="form" style={{ maxWidth: 860, marginTop: 20 }} onSubmit={save}>
        <Personal a={app} />
        <WorkFields userId={b.id} w={w} set={setW} />
        <div className="row"><button type="submit" className="acc">Enregistrer</button><button type="button" className="ghost" onClick={() => setEditing(false)}>Annuler</button></div>
      </form></>
  );

  const list = orders ?? [];
  const pend = list.filter((o) => o.status === 'en_attente'), act = list.filter((o) => ['acceptee', 'en_route', 'sur_place'].includes(o.status));
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const done = list.filter((o) => o.status === 'terminee'), today = done.filter((o) => new Date(o.done_at ?? o.created_at) >= d0);
  const sum = (l: Order[]) => l.reduce((t, o) => t + o.subtotal_cents, 0);

  return <>
    <div className="row sp"><h1>Bonjour <i className="it">{app.first_name}</i></h1><button className="ghost" onClick={() => setEditing(true)}>Modifier mon profil</button></div>
    <div className={`switch ${b.online ? 'on' : ''}`}>
      <button onClick={toggle}>{b.online ? 'Passer hors ligne' : 'Passer en ligne'}</button>
      <div><b style={{ fontSize: 18 }}>{b.online ? 'Vous êtes en ligne' : 'Vous êtes hors ligne'}</b>
        <div className="meta">{b.online ? `Les clients autour de ${zoneName(b.zone)} (${b.radius_km} km) vous voient et peuvent commander.` : 'Passez en ligne quand vous êtes prêt à vous déplacer.'}</div></div>
    </div>
    <div className="stats">
      <div><div className="note">Aujourd’hui</div><div className="stat">{eur(sum(today))}</div><div className="note">{today.length} prestation(s)</div></div>
      <div><div className="note">Total encaissé</div><div className="stat">{eur(sum(done))}</div><div className="note">{done.length} prestation(s)</div></div>
      <div><div className="note">Abonnement</div><div className="stat">{price}</div><div className="note">{renews ? 'Renouvelé le ' + new Date(renews).toLocaleDateString('fr-FR') : 'Actif'}</div></div>
    </div>
    <h3>Nouvelles commandes</h3>
    {pend.length ? pend.map((o) => <ProOrder key={o.id} o={o} reload={reload} />) : <div className="empty">Aucune nouvelle commande{b.online ? ' pour l’instant.' : '. Passez en ligne pour en recevoir.'}</div>}
    {act.length > 0 && <><h3 style={{ marginTop: 24 }}>En cours</h3>{act.map((o) => <ProOrder key={o.id} o={o} reload={reload} />)}</>}
    <div className="row" style={{ marginTop: 32 }}>
      <PostButton ghost url="/api/pro/portal" label="Gérer mon abonnement" />
      <PostButton ghost url="/api/pro/connect" label="Mes virements (Stripe)" />
    </div>
  </>;
}
