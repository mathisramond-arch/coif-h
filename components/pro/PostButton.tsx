'use client';
import { useState } from 'react';
import { toast } from '../Toast';

/** Bouton qui appelle le serveur puis redirige vers Stripe. */
export function PostButton({ url, label, ghost }: { url: string; label: string; ghost?: boolean }) {
  const [busy, setBusy] = useState(false);
  return <button className={ghost ? 'ghost' : 'acc'} disabled={busy} onClick={async () => {
    setBusy(true);
    const r = await fetch(url, { method: 'POST' }); const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) location.href = j.url; else { toast(j.error || 'Une erreur est survenue, réessayez.'); setBusy(false); }
  }}>{busy ? 'Un instant…' : label}</button>;
}
