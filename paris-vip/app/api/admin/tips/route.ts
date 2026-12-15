import { NextResponse } from 'next/server';
import { me, supabaseAdmin } from '@/lib/supabase/server';

const KINDS = ['safe', 'fun'];
const RESULTS = ['en_cours', 'gagne', 'perdu', 'rembourse'];
const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function guard() {
  const u = await me();
  return u?.isAdmin ? null : NextResponse.json({ error: 'Réservé à l’admin.' }, { status: 403 });
}

// Ajouter un pari.
export async function POST(req: Request) {
  const no = await guard(); if (no) return no;
  const b = await req.json().catch(() => ({}));
  const odds = Number(String(b.odds ?? '').replace(',', '.'));
  const tip = {
    day: txt(b.day, 10), kind: txt(b.kind, 10), sport: txt(b.sport, 40) || 'Football', competition: txt(b.competition, 80),
    match: txt(b.match, 120), pick: txt(b.pick, 500), odds, analysis: txt(b.analysis, 2000),
    kickoff: b.kickoff ? new Date(b.kickoff).toISOString() : null,
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tip.day) || !KINDS.includes(tip.kind) || !tip.match || !tip.pick || !(odds >= 1))
    return NextResponse.json({ error: 'Remplis la date, le type, le match, le pronostic et une cote d’au moins 1.' }, { status: 400 });
  const { data, error } = await supabaseAdmin().from('tips').insert(tip).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// Changer le résultat d'un pari.
export async function PATCH(req: Request) {
  const no = await guard(); if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (!b.id || !RESULTS.includes(b.result)) return NextResponse.json({ error: 'Résultat invalide.' }, { status: 400 });
  const { error } = await supabaseAdmin().from('tips').update({ result: b.result }).eq('id', b.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// Supprimer un pari.
export async function DELETE(req: Request) {
  const no = await guard(); if (no) return no;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id manquant' }, { status: 400 });
  const { error } = await supabaseAdmin().from('tips').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
