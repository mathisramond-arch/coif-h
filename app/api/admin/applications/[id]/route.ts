import { NextResponse } from 'next/server';
import { currentUser, isAdmin, supabaseAdmin } from '@/lib/supabase/server';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) return NextResponse.json({ error: 'Réservé à l’admin.' }, { status: 403 });
  const { id } = await params;
  const { action, reason } = await req.json().catch(() => ({}));
  const db = supabaseAdmin();
  const { data: a } = await db.from('barber_applications').select('*').eq('id', id).maybeSingle();
  if (!a) return NextResponse.json({ error: 'Candidature introuvable.' }, { status: 404 });

  if (action === 'refuse') {
    await db.from('barber_applications').update({ status: 'refusee', reason: String(reason ?? '').slice(0, 300) || null }).eq('id', id);
    return NextResponse.json({ ok: true });
  }
  if (action !== 'approve') return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });

  // Crée le profil public : nom affiché = prénom + initiale du nom (verrouillé).
  const { error } = await db.from('barbers').upsert({
    id, display_name: `${a.first_name} ${a.last_name.trim()[0] ?? ''}.`.trim(), since_year: a.since_year,
    styles: a.styles, zone: a.zone, radius_km: a.radius_km, bio: a.bio, photos: a.photos, services: a.services,
  });
  if (error) return NextResponse.json({ error: 'Impossible de créer le barbier.' }, { status: 500 });
  await db.from('barber_private').upsert({ id }, { onConflict: 'id', ignoreDuplicates: true });
  await db.from('barber_applications').update({ status: 'approuvee', reason: null }).eq('id', id);
  return NextResponse.json({ ok: true });
}
