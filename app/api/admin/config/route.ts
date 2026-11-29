import { NextResponse } from 'next/server';
import { currentUser, isAdmin, supabaseAdmin } from '@/lib/supabase/server';

const KEYS = ['sub_price_cents', 't1_cents', 'f1_cents', 't2_cents', 'f2_cents', 'f3_cents'] as const;

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) return NextResponse.json({ error: 'Réservé à l’admin.' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const row: Record<string, number> = {};
  for (const k of KEYS) { const v = Math.round(Number(b[k])); if (!(v >= 0 && v <= 100000)) return NextResponse.json({ error: 'Valeur invalide.' }, { status: 400 }); row[k] = v; }
  if (row.t2_cents <= row.t1_cents) return NextResponse.json({ error: 'Le deuxième seuil doit être plus grand que le premier.' }, { status: 400 });
  await supabaseAdmin().from('platform_config').update(row).eq('id', 1);
  return NextResponse.json({ ok: true });
}
