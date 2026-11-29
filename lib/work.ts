import type { Service } from './types';

export type Work = { photos: string[]; styles: string[]; zone: string; radius_km: number; services: Service[]; bio: string };
export const emptyWork: Work = { photos: [], styles: [], zone: 'lyon3', radius_km: 5, bio: '',
  services: [{ n: 'Coupe homme', p: 2000, d: 30 }, { n: 'Taille de barbe', p: 1200, d: 20 }] };

export function checkWork(w: Work) {
  if (!w.photos.length) return 'Ajoutez au moins une photo.';
  if (!w.styles.length) return 'Cochez au moins un style.';
  if (!w.services.filter((s) => s.n.trim() && s.p > 0).length) return 'Ajoutez au moins une prestation avec un prix.';
  return '';
}
export const cleanWork = (w: Work): Work => ({ ...w, bio: w.bio.trim().slice(0, 400),
  services: w.services.filter((s) => s.n.trim() && s.p > 0).map((s) => ({ n: s.n.trim().slice(0, 60), p: Math.round(s.p), d: Math.max(5, Math.round(s.d) || 30) })) });

