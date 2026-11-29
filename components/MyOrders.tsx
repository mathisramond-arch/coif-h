'use client';
import { useEffect, useState } from 'react';
import { eur } from '@/lib/money';
import { ACTIVE, STATUS_LABEL, type Order } from '@/lib/types';
import { useOrders, orderAction } from './useOrders';

const STEPS = ['en_attente', 'acceptee', 'en_route', 'sur_place', 'terminee'] as const;
const ftime = (t: string) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function Track({ o, reload }: { o: Order; reload: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 20000); return () => clearInterval(t); }, []);
  const i = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  const left = o.arrive_at ? Math.max(0, Math.ceil((new Date(o.arrive_at).getTime() - Date.now()) / 60000)) : o.eta_min;
  const coming = ['en_attente', 'acceptee', 'en_route'].includes(o.status);
  return (
    <div className="box">
      <div className="meta">{o.barber_name} · {o.items.map((s) => s.n).join(', ')}</div>
      {coming ? <>
        <div className="big">{left}<small> min</small></div>
        <p className="meta">{o.arrive_at ? 'Arrivée prévue vers ' + ftime(o.arrive_at) : 'Temps estimé, confirmé dès que le barbier accepte'}</p>
      </> : <h2 style={{ margin: '10px 0' }}>{STATUS_LABEL[o.status]}</h2>}
      <ol className="steps">{STEPS.map((s, k) => <li key={s} className={k < i ? 'done' : k === i ? 'now' : ''}>{STATUS_LABEL[s]}</li>)}</ol>
      <p className="meta">{o.address} · payé {eur(o.total_cents)}, dont {eur(o.fee_cents)} de frais de service</p>
      {o.status === 'en_attente' && <div><button className="ghost" onClick={async () => { if (await orderAction(o.id, 'cancel')) reload(); }}>Annuler la commande</button></div>}
    </div>
  );
}

export function MyOrders({ userId }: { userId: string }) {
  const { orders, reload } = useOrders('client_id', userId);
  if (!orders) return <p className="meta">Chargement…</p>;
  const act = orders.filter((o) => ACTIVE.includes(o.status)), past = orders.filter((o) => !ACTIVE.includes(o.status));
  return <>
    {act.length ? act.map((o) => <Track key={o.id} o={o} reload={reload} />) : <div className="empty">Aucune commande en cours. Choisissez un barbier en ligne.</div>}
    {past.length > 0 && <>
      <h3 style={{ marginTop: 28 }}>Historique</h3>
      {past.map((o) => (
        <div key={o.id} className="line">
          <div><b>{o.barber_name}</b> · {o.items.map((s) => s.n).join(', ')}
            <div className="note">{new Date(o.created_at).toLocaleDateString('fr-FR')} · {STATUS_LABEL[o.status]}</div></div>
          <span className="price">{eur(o.total_cents)}</span>
        </div>
      ))}
    </>}
  </>;
}
