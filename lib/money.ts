export type Config = { sub_price_cents: number; t1_cents: number; f1_cents: number; t2_cents: number; f2_cents: number; f3_cents: number };
export const DEFAULT_CONFIG: Config = { sub_price_cents: 2500, t1_cents: 1500, f1_cents: 50, t2_cents: 3000, f2_cents: 75, f3_cents: 100 };

/** Frais de service payés par le client : 0,50 € sous 15 €, 0,75 € de 15 à 30 €, 1 € au-delà. */
export function serviceFee(subtotalCents: number, c: Config = DEFAULT_CONFIG) {
  if (subtotalCents <= 0) return 0;
  if (subtotalCents < c.t1_cents) return c.f1_cents;
  if (subtotalCents <= c.t2_cents) return c.f2_cents;
  return c.f3_cents;
}

export const eur = (cents: number) => {
  const n = (cents || 0) / 100;
  return n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
};
