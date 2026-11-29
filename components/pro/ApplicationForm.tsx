'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { WorkFields, emptyWork, checkWork, cleanWork, type Work } from './WorkFields';
import { toast } from '../Toast';

export function ApplicationForm({ userId, email }: { userId: string; email: string }) {
  const router = useRouter();
  const [p, setP] = useState({ first_name: '', last_name: '', email, phone: '', since_year: '' });
  const [w, setW] = useState<Work>(emptyWork);
  const [busy, setBusy] = useState(false);
  const year = new Date().getFullYear();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const bad = checkWork(w); if (bad) return toast(bad);
    setBusy(true);
    const r = await fetch('/api/pro/apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...p, ...cleanWork(w) }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) router.refresh(); else { toast(j.error || 'Envoi impossible, réessayez.'); setBusy(false); }
  }
  const f = (k: keyof typeof p) => ({ value: p[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value }) });

  return (
    <form className="form" style={{ maxWidth: 860, marginTop: 24 }} onSubmit={submit}>
      <fieldset><legend>Vous</legend><div className="two">
        <div><label htmlFor="aF">Prénom</label><input id="aF" required autoComplete="given-name" {...f('first_name')} /></div>
        <div><label htmlFor="aL">Nom</label><input id="aL" required autoComplete="family-name" {...f('last_name')} /></div>
        <div><label htmlFor="aE">Email</label><input id="aE" type="email" required autoComplete="email" {...f('email')} /></div>
        <div><label htmlFor="aP">Téléphone</label><input id="aP" type="tel" required autoComplete="tel" {...f('phone')} /></div>
        <div><label htmlFor="aS">Vous exercez depuis (année)</label><input id="aS" type="number" min={1960} max={year} required placeholder="2018" {...f('since_year')} /></div>
      </div>
        <p className="note">Prénom, nom, email et téléphone ne pourront plus être modifiés après l’envoi.</p></fieldset>
      <WorkFields userId={userId} w={w} set={setW} />
      <div className="row"><button type="submit" className="acc" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma candidature'}</button></div>
    </form>
  );
}
