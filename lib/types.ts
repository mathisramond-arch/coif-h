export type Service = { n: string; p: number; d: number }; // nom, prix en centimes, durée en minutes
export type Barber = {
  id: string; display_name: string; since_year: number; styles: string[]; zone: string; radius_km: number;
  bio: string; photos: string[]; services: Service[]; online: boolean; listed: boolean; busy_until: string | null;
};
export type OrderStatus = 'a_payer' | 'en_attente' | 'acceptee' | 'en_route' | 'sur_place' | 'terminee' | 'refusee' | 'annulee';
export type Order = {
  id: string; client_id: string; barber_id: string; barber_name: string; client_name: string; phone: string; address: string;
  zone: string; items: Service[]; subtotal_cents: number; fee_cents: number; total_cents: number; duration_min: number;
  eta_min: number; arrive_at: string | null; status: OrderStatus; refunded: boolean; created_at: string; done_at: string | null;
};
export const STATUS_LABEL: Record<OrderStatus, string> = {
  a_payer: 'Paiement en cours', en_attente: 'Commande envoyée, en attente du barbier', acceptee: 'Acceptée, le barbier se prépare',
  en_route: 'En route vers vous', sur_place: 'Arrivé, la prestation commence', terminee: 'Terminé, merci',
  refusee: 'Refusée par le barbier, remboursée', annulee: 'Annulée, remboursée',
};
export const ACTIVE: OrderStatus[] = ['en_attente', 'acceptee', 'en_route', 'sur_place'];
export const yrs = (since: number) => {
  const n = new Date().getFullYear() - (since || new Date().getFullYear());
  return n < 1 ? 'Moins d’un an de métier' : `${n} an${n > 1 ? 's' : ''} de métier`;
};
export const photoUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/photos/${path}`;
export const busyMin = (b: Pick<Barber, 'busy_until'>) =>
  b.busy_until ? Math.max(0, Math.ceil((new Date(b.busy_until).getTime() - Date.now()) / 60000)) : 0;
