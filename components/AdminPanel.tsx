'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { eur, type Config } from '@/lib/money';
import { zoneName } from '@/lib/zones';
import { photoUrl, STATUS_LABEL, type Order, type Service } from '@/lib/types';
import { toast } from './Toast';

type App = { id: string; first_name: string; last_name: string; email: string; phone: string; since_year: number; styles: string[]; zone: string; radius_km: number; photos: string[]; services: Service[]; bio: string; status: string; created_at: string };
type Sub = { id: string; barber_id: string | null; amount_cents: number; paid_at: string };
type B = { id: string; display_name: string; online: boolean; listed: boolean };

const post = async (url: string, body: unknown) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) toast((await r.json().catch(() => ({}))).error || 'Erreur.');
  return r.ok;
};

export function AdminPanel({ apps, orders, subs, config, barbers }: { apps: App[]; orders: Order[]; subs: Sub[]; config: Config; barbers: B[] }) {
  const router = useRouter();
  const [c, setC] = useState(config);
  const paid = orders.filter((o) => !o.refunded && !['annulee', 'refusee'].includes(o.status));
  const fees = paid.reduce((t, o) => t + o.fee_cents, 0), subTotal = subs.reduce((t, s) => t + s.amount_cents, 0);
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const month = paid.filter((o) => new Date(o.created_at) >= m0).reduce((t, o) => t + o.fee_cents, 0) + subs.filter((s) => new Date(s.paid_at) >= m0).reduce((t, s) => t + s.amount_cents, 0);
  const name = (id: string | null) => barbers.find((b) => b.id === id)?.display_name ?? '–';
  const pending = apps.filter((a) => a.status === 'en_attente');
  const cents = (k: keyof Config) => ({ value: c[k] / 100, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: Math.round(parseFloat(e.target.value) * 100) || 0 }) });

  async function decide(a: App, action: 'approve' | 'refuse') {
    const reason = action === 'refuse' ? prompt('Motif du refus (affiché au barbier) :') ?? '' : '';
    if (await post(`/api/admin/applications/${a.id}`, { action, reason })) { toast(action === 'approve' ? 'Candidature validée.' : 'Candidature refusée.'); router.refresh(); }
  }

  return <>
    <h2>Administration</h2><p className="meta">Candidatures des barbiers, revenus et tarifs.</p>
    <div className="stats">
      <div><div className="note">Revenus ce mois</div><div className="stat">{eur(month)}</div></div>
      <div><div className="note">Frais de service (total)</div><div className="stat">{eur(fees)}</div><div className="note">{paid.length} commande(s)</div></div>
      <div><div className="note">Abonnements (total)</div><div className="stat">{eur(subTotal)}</div><div className="note">{subs.length} paiement(s)</div></div>
      <div><div className="note">Barbiers visibles</div><div className="stat">{barbers.filter((b) => b.listed).length}</div><div className="note">{barbers.filter((b) => b.online).length} en ligne</div></div>
    </div>

    <h3 style={{ marginTop: 24 }}>Candidatures à examiner ({pending.length})</h3>
    {pending.length ? pending.map((a) => (
      <div key={a.id} className="box">
        <div className="row sp"><b style={{ fontSize: 18 }}>{a.first_name} {a.last_name}</b><span className="note">{new Date(a.created_at).toLocaleDateString('fr-FR')}</span></div>
        <div className="meta">{a.email} · {a.phone} · depuis {a.since_year} · {zoneName(a.zone)}, {a.radius_km} km</div>
        <div className="tags">{a.styles.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        <div className="thumbs">{a.photos.map((p) => <div key={p}><img src={photoUrl(p)} alt="" /></div>)}</div>
        <div className="meta">{a.services.map((s) => `${s.n} ${eur(s.p)}`).join(' · ')}</div>
        {a.bio && <p>{a.bio}</p>}
        <div className="row"><button className="acc" onClick={() => decide(a, 'approve')}>Valider</button><button className="ghost" onClick={() => decide(a, 'refuse')}>Refuser</button></div>
      </div>
    )) : <div className="empty">Aucune candidature en attente.</div>}

    <form className="form" style={{ marginTop: 32 }} onSubmit={async (e) => { e.preventDefault(); if (await post('/api/admin/config', c)) toast('Tarifs enregistrés.'); }}>
      <fieldset><legend>Tarifs</legend>
        <div style={{ maxWidth: 280 }}><label htmlFor="cSub">Abonnement barbier (€ / mois)</label><input id="cSub" type="number" min={0} step={0.5} {...cents('sub_price_cents')} /></div>
        <p className="note">Le nouveau prix s’applique aux nouveaux abonnements.</p>
        <p className="meta" style={{ margin: '14px 0 6px' }}>Frais de service payés par le client, selon le montant de la commande :</p>
        <div className="row" style={{ alignItems: 'end' }}>
          <div style={{ flex: '1 1 130px' }}><label>Moins de (€)</label><input type="number" min={0} step={1} {...cents('t1_cents')} /></div>
          <div style={{ flex: '1 1 130px' }}><label>Frais (€)</label><input type="number" min={0} step={0.05} {...cents('f1_cents')} /></div>
          <div style={{ flex: '1 1 130px' }}><label>Jusqu’à (€)</label><input type="number" min={0} step={1} {...cents('t2_cents')} /></div>
          <div style={{ flex: '1 1 130px' }}><label>Frais (€)</label><input type="number" min={0} step={0.05} {...cents('f2_cents')} /></div>
          <div style={{ flex: '1 1 130px' }}><label>Au-delà, frais (€)</label><input type="number" min={0} step={0.05} {...cents('f3_cents')} /></div>
        </div>
        <div className="row" style={{ marginTop: 14 }}><button type="submit">Enregistrer les tarifs</button></div>
      </fieldset>
    </form>

    <h3 style={{ marginTop: 32 }}>Abonnements payés</h3>
    <div className="scroll"><table><thead><tr><th>Date</th><th>Barbier</th><th className="n">Montant</th></tr></thead>
      <tbody>{subs.map((s) => <tr key={s.id}><td>{new Date(s.paid_at).toLocaleDateString('fr-FR')}</td><td>{name(s.barber_id)}</td><td className="n">{eur(s.amount_cents)}</td></tr>)}</tbody></table></div>

    <h3 style={{ marginTop: 32 }}>Commandes et frais</h3>
    <div className="scroll"><table><thead><tr><th>Date</th><th>Barbier</th><th>Client</th><th>État</th><th className="n">Prestations</th><th className="n">Frais</th></tr></thead>
      <tbody>{orders.map((o) => <tr key={o.id}><td>{new Date(o.created_at).toLocaleDateString('fr-FR')}</td><td>{o.barber_name}</td><td>{o.client_name}</td><td>{STATUS_LABEL[o.status]}</td><td className="n">{eur(o.subtotal_cents)}</td><td className="n">{o.refunded ? 'remboursé' : eur(o.fee_cents)}</td></tr>)}</tbody></table></div>
  </>;
}
