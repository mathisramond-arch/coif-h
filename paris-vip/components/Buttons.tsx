'use client';
import { useState } from 'react';

async function go(path: string, setErr: (s: string) => void, setBusy: (b: boolean) => void) {
  setBusy(true); setErr('');
  const r = await fetch(path, { method: 'POST' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = '/connexion?next=/compte'; return; }
  if (j.url) { location.href = j.url; return; }
  setErr(j.error ?? 'Une erreur est survenue, réessaie.'); setBusy(false);
}

/** Bouton d'abonnement avec confirmation de majorité. */
export function SubscribeButton({ label }: { label: string }) {
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="form" style={{ gap: 12 }}>
      <label className="check"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
        <span>J’ai plus de 18 ans et je comprends que les pronostics ne garantissent aucun gain.</span></label>
      <button className="gold" disabled={!adult || busy} onClick={() => go('/api/vip/checkout', setErr, setBusy)}>{busy ? 'Redirection…' : label}</button>
      {err && <p className="err" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}

export function PortalButton() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div>
      <button className="ghost" disabled={busy} onClick={() => go('/api/vip/portal', setErr, setBusy)}>Gérer ma carte ou résilier</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
