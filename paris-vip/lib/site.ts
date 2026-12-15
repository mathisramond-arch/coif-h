// Réglages du site : change le nom et le prix ici.
export const SITE_NAME = 'Pronos VIP';
export const PRICE_CENTS = 999; // 9,99 € par mois
export const PRICE_LABEL = '9,99 €';

export type Kind = 'safe' | 'fun';
export type Result = 'en_cours' | 'gagne' | 'perdu' | 'rembourse';
export type Tip = {
  id: string; day: string; kind: Kind; sport: string; competition: string; match: string;
  pick: string; odds: number; kickoff: string | null; analysis: string; result: Result;
};
export type Teaser = Pick<Tip, 'id' | 'day' | 'kind' | 'sport' | 'competition' | 'kickoff'>;

export const KIND_LABEL: Record<Kind, string> = { safe: 'Safe', fun: 'Fun' };
export const RESULT_LABEL: Record<Result, string> = { en_cours: 'En cours', gagne: 'Gagné', perdu: 'Perdu', rembourse: 'Remboursé' };

/** Date du jour à Paris, au format AAAA-MM-JJ. */
export const parisToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export const fmtDay = (d: string) => {
  const s = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const fmtHour = (t: string | null) =>
  t ? new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(t)) : '';
export const fmtOdds = (o: number) => Number(o).toFixed(2).replace('.', ',');

/** Bilan pour une mise de 1 unité par pari. */
export function stats(tips: Tip[]) {
  const done = tips.filter((t) => t.result !== 'en_cours');
  const won = done.filter((t) => t.result === 'gagne').length;
  const lost = done.filter((t) => t.result === 'perdu').length;
  const profit = done.reduce((s, t) => s + (t.result === 'gagne' ? Number(t.odds) - 1 : t.result === 'perdu' ? -1 : 0), 0);
  const staked = won + lost;
  return { count: done.length, won, lost, rate: staked ? Math.round((won / staked) * 100) : null, profit, roi: staked ? Math.round((profit / staked) * 100) : null };
}
