'use client';
import { useState } from 'react';
import { KIND_LABEL, RESULT_LABEL, fmtDay, fmtHour, fmtOdds, parisToday, type Kind, type Result, type Tip } from '@/lib/site';

const EMPTY = { kind: 'safe' as Kind, sport: 'Football', competition: '', match: '', pick: '', odds: '', time: '', analysis: '' };

export function AdminPanel({ initial }: { initial: Tip[] }) {
  const [tips, setTips] = useState(initial);
  const [day, setDay] = useState(parisToday());
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    // L'heure est saisie à l'heure française (celle de ton téléphone) et convertie ici.
    const kickoff = f.time ? new Date(`${day}T${f.time}`).toISOString() : null;
    const r = await fetch('/api/admin/tips', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, day, kickoff }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? 'Erreur.' }); return; }
    setTips([j as Tip, ...tips].sort((a, b) => b.day.localeCompare(a.day) || b.kind.localeCompare(a.kind)));
    setMsg({ ok: true, text: `${KIND_LABEL[f.kind]} publié ✔` });
    setF({ ...EMPTY, kind: f.kind === 'safe' ? 'fun' : 'safe', sport: f.sport });
  }

  async function setResult(id: string, result: Result) {
    const r = await fetch('/api/admin/tips', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, result }) });
    if (r.ok) setTips(tips.map((t) => (t.id === id ? { ...t, result } : t)));
  }

  async function remove(t: Tip) {
    if (!confirm(`Supprimer « ${t.match} » ?`)) return;
    const r = await fetch(`/api/admin/tips?id=${t.id}`, { method: 'DELETE' });
    if (r.ok) setTips(tips.filter((x) => x.id !== t.id));
  }

  return (
    <>
      <form className="box form" onSubmit={add}>
        <h3>Publier un pari</h3>
        <div className="seg" role="radiogroup" aria-label="Type">
          {(['safe', 'fun'] as Kind[]).map((k) => (
            <label key={k} className={k}><input type="radio" name="kind" checked={f.kind === k} onChange={() => setF({ ...f, kind: k })} /><span>{KIND_LABEL[k]}</span></label>
          ))}
        </div>
        <div className="grid2">
          <div><label htmlFor="d">Jour</label><input id="d" type="date" required value={day} onChange={(e) => setDay(e.target.value)} /></div>
          <div><label htmlFor="h">Heure du match (facultatif)</label><input id="h" type="time" value={f.time} onChange={set('time')} /></div>
          <div><label htmlFor="s">Sport</label><input id="s" value={f.sport} onChange={set('sport')} /></div>
          <div><label htmlFor="c">Compétition</label><input id="c" placeholder="Ligue 1" value={f.competition} onChange={set('competition')} /></div>
        </div>
        <div><label htmlFor="m">Match</label><input id="m" required placeholder="PSG – OM" value={f.match} onChange={set('match')} /></div>
        <div><label htmlFor="p">Pronostic</label><textarea id="p" required placeholder="PSG gagne + plus de 1,5 but" value={f.pick} onChange={set('pick')} style={{ minHeight: 70 }} /></div>
        <div style={{ maxWidth: 200 }}><label htmlFor="o">Cote</label><input id="o" required inputMode="decimal" placeholder="1,65" value={f.odds} onChange={set('odds')} /></div>
        <div><label htmlFor="a">Analyse (facultatif)</label><textarea id="a" value={f.analysis} onChange={set('analysis')} /></div>
        <div className="row"><button className="gold" disabled={busy}>{busy ? 'Publication…' : `Publier le ${KIND_LABEL[f.kind]}`}</button>
          {msg && <span className={msg.ok ? 'ok' : 'err'}>{msg.text}</span>}</div>
      </form>

      <h2 style={{ marginTop: 36 }}>Paris publiés</h2>
      {tips.length === 0 && <p className="meta">Aucun pari pour l’instant.</p>}
      {tips.map((t) => (
        <div className="box" key={t.id}>
          <div className="row sp">
            <span><b style={{ color: t.kind === 'safe' ? 'var(--safe)' : 'var(--fun)' }}>{KIND_LABEL[t.kind]}</b> · {fmtDay(t.day)}{t.kickoff && ` · ${fmtHour(t.kickoff)}`}</span>
            <span className={`badge ${t.result}`}>{RESULT_LABEL[t.result]}</span>
          </div>
          <div><b>{t.match}</b> — {t.pick} <span className="meta">@ {fmtOdds(t.odds)}</span></div>
          <div className="row">
            {(['gagne', 'perdu', 'rembourse', 'en_cours'] as Result[]).map((r) => (
              <button key={r} className={`small ${t.result === r ? '' : 'ghost'}`} onClick={() => setResult(t.id, r)}>{RESULT_LABEL[r]}</button>
            ))}
            <button className="small ghost" style={{ marginLeft: 'auto', color: 'var(--bad)' }} onClick={() => remove(t)}>Supprimer</button>
          </div>
        </div>
      ))}
    </>
  );
}
