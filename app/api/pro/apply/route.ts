import { NextResponse } from 'next/server';
import { currentUser, supabaseAdmin } from '@/lib/supabase/server';
import { STYLES, isZone } from '@/lib/zones';
import { checkWork, cleanWork, type Work } from '@/lib/work';

const s = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const year = Number(b.since_year), now = new Date().getFullYear();
  const w = cleanWork({ photos: [], styles: [], zone: '', radius_km: 5, services: [], bio: '', ...b } as Work);
  w.photos = (Array.isArray(b.photos) ? b.photos : []).filter((p: string) => typeof p === 'string' && p.startsWith(user.id + '/')).slice(0, 6);
  w.styles = (Array.isArray(b.styles) ? b.styles : []).filter((x: string) => STYLES.includes(x));
  const row = {
    id: user.id, first_name: s(b.first_name, 60), last_name: s(b.last_name, 60), email: s(b.email, 120), phone: s(b.phone, 30),
    since_year: year, ...w, radius_km: Math.min(20, Math.max(1, Number(b.radius_km) || 5)),
  };
  if (!row.first_name || !row.last_name || !row.email || !row.phone) return NextResponse.json({ error: 'Remplissez toutes vos informations.' }, { status: 400 });
  if (!(year >= 1960 && year <= now)) return NextResponse.json({ error: 'Année de début invalide.' }, { status: 400 });
  if (!isZone(row.zone)) return NextResponse.json({ error: 'Zone invalide.' }, { status: 400 });
  const bad = checkWork(row); if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  // Une seule candidature par compte : elle ne peut plus être modifiée ensuite.
  const { error } = await supabaseAdmin().from('barber_applications').insert(row);
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'Vous avez déjà envoyé une candidature.' : 'Envoi impossible.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
