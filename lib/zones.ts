// Quartiers desservis : [code, nom, latitude, longitude]
export const ZONES: [string, string, number, number][] = [
  ['lyon1', 'Lyon 1er', 45.767, 4.834], ['lyon2', 'Lyon 2e', 45.749, 4.827], ['lyon3', 'Lyon 3e', 45.76, 4.851],
  ['lyon4', 'Lyon 4e', 45.778, 4.827], ['lyon5', 'Lyon 5e', 45.756, 4.802], ['lyon6', 'Lyon 6e', 45.769, 4.85],
  ['lyon7', 'Lyon 7e', 45.733, 4.84], ['lyon8', 'Lyon 8e', 45.736, 4.869], ['lyon9', 'Lyon 9e', 45.775, 4.805],
  ['villeurbanne', 'Villeurbanne', 45.767, 4.88], ['caluire', 'Caluire-et-Cuire', 45.795, 4.846], ['bron', 'Bron', 45.738, 4.912],
  ['venissieux', 'Vénissieux', 45.697, 4.886], ['oullins', 'Oullins', 45.714, 4.808], ['ecully', 'Écully', 45.775, 4.776],
];
const ZN = Object.fromEntries(ZONES.map((z) => [z[0], z]));
export const isZone = (z: string) => z in ZN;
export const zoneName = (z: string) => ZN[z]?.[1] ?? '';

export const STYLES = ['Dégradé', 'Taper fade', 'Coupe ciseaux', 'Rasage traditionnel', 'Taille de barbe', 'Contours', 'Afro', 'Tresses et twists', 'Coupe enfant', 'Coloration'];

/** Distance routière approximative en km entre deux quartiers. */
export function km(a: string, b: string) {
  const A = ZN[a], B = ZN[b];
  if (!A || !B) return 99;
  const R = 6371, rad = Math.PI / 180;
  const dl = (B[2] - A[2]) * rad, dg = (B[3] - A[3]) * rad;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(A[2] * rad) * Math.cos(B[2] * rad) * Math.sin(dg / 2) ** 2;
  return Math.max(0.8, 2 * R * Math.asin(Math.sqrt(x)) * 1.3);
}

/** Temps d'arrivée estimé en minutes (arrondi à 5), en tenant compte d'une prestation en cours. */
export function eta(barberZone: string, clientZone: string, busyMin = 0) {
  return Math.max(10, Math.ceil((8 + (km(barberZone, clientZone) / 18) * 60 + busyMin) / 5) * 5);
}
export const fkm = (n: number) => n.toFixed(1).replace('.', ',');
