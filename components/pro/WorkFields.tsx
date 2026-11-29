'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { STYLES, ZONES } from '@/lib/zones';
import { photoUrl, type Service } from '@/lib/types';
import type { Work } from '@/lib/work';
export { emptyWork, checkWork, cleanWork, type Work } from '@/lib/work';
import { toast } from '../Toast';

/** Réduit une photo à 1200 px max en JPEG avant l'envoi. */
function shrink(file: File): Promise<Blob> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? res(b) : rej()), 'image/jpeg', 0.82);
    };
    im.onerror = rej; im.src = URL.createObjectURL(file);
  });
}

export function WorkFields({ userId, w, set }: { userId: string; w: Work; set: (w: Work) => void }) {
  const [up, setUp] = useState(false);
  async function addPhotos(files: FileList | null) {
    if (!files) return;
    setUp(true);
    const sb = supabaseBrowser(), added: string[] = [];
    for (const f of [...files].slice(0, 6 - w.photos.length)) {
      try {
        const path = `${userId}/${crypto.randomUUID()}.jpg`;
        const { error } = await sb.storage.from('photos').upload(path, await shrink(f), { contentType: 'image/jpeg' });
        if (error) throw error; added.push(path);
      } catch { toast('Une photo n’a pas pu être envoyée.'); }
    }
    set({ ...w, photos: [...w.photos, ...added] }); setUp(false);
  }
  const svc = (i: number, k: keyof Service, v: string) =>
    set({ ...w, services: w.services.map((s, j) => j !== i ? s : { ...s, [k]: k === 'n' ? v : k === 'p' ? Math.round(parseFloat(v.replace(',', '.')) * 100) || 0 : +v || 0 }) });

  return <>
    <fieldset><legend>Photos de vos coupes</legend>
      <p className="note" style={{ marginTop: 0 }}>De 1 à 6 photos. La première sert de photo principale dans le fil.</p>
      {w.photos.length < 6 && <input type="file" accept="image/*" multiple disabled={up} onChange={(e) => addPhotos(e.target.files)} />}
      {up && <p className="note">Envoi en cours…</p>}
      <div className="thumbs">{w.photos.map((p, k) => (
        <div key={p}><img src={photoUrl(p)} alt={`Photo ${k + 1}`} />
          <button type="button" aria-label="Retirer la photo" onClick={() => set({ ...w, photos: w.photos.filter((x) => x !== p) })}>✕</button></div>
      ))}</div>
    </fieldset>
    <fieldset><legend>Styles de coupe</legend><div className="checks">{STYLES.map((s) => (
      <label key={s}><input type="checkbox" checked={w.styles.includes(s)}
        onChange={(e) => set({ ...w, styles: e.target.checked ? [...w.styles, s] : w.styles.filter((x) => x !== s) })} />{s}</label>
    ))}</div></fieldset>
    <fieldset><legend>Zone d’intervention</legend><div className="two">
      <div><label htmlFor="pz">Point de départ</label>
        <select id="pz" value={w.zone} onChange={(e) => set({ ...w, zone: e.target.value })}>{ZONES.map((z) => <option key={z[0]} value={z[0]}>{z[1]}</option>)}</select></div>
      <div><label htmlFor="pr">Rayon : {w.radius_km} km</label>
        <input id="pr" type="range" min={1} max={20} value={w.radius_km} style={{ padding: 0 }} onChange={(e) => set({ ...w, radius_km: +e.target.value })} /></div>
    </div></fieldset>
    <fieldset><legend>Prestations et prix</legend><div className="note">Prestation · durée (min) · prix (€)</div>
      {w.services.map((s, i) => (
        <div className="svrow" key={i}>
          <input placeholder="Prestation" aria-label="Prestation" value={s.n} onChange={(e) => svc(i, 'n', e.target.value)} />
          <input type="number" min={5} step={5} aria-label="Durée en minutes" value={s.d} onChange={(e) => svc(i, 'd', e.target.value)} />
          <input type="number" min={0} step={1} aria-label="Prix en euros" placeholder="€" defaultValue={s.p ? s.p / 100 : ''} onChange={(e) => svc(i, 'p', e.target.value)} />
          <button type="button" className="x" aria-label="Retirer" onClick={() => set({ ...w, services: w.services.filter((_, j) => j !== i) })}>✕</button>
        </div>
      ))}
      <button type="button" className="ghost" style={{ marginTop: 10 }} onClick={() => set({ ...w, services: [...w.services, { n: '', p: 0, d: 30 }] })}>Ajouter une prestation</button>
    </fieldset>
    <div><label htmlFor="pb">Présentation courte</label><textarea id="pb" maxLength={400} value={w.bio} onChange={(e) => set({ ...w, bio: e.target.value })} /></div>
  </>;
}
