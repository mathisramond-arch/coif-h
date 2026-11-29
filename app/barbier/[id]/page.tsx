import { notFound } from 'next/navigation';
import { supabaseServer, currentUser } from '@/lib/supabase/server';
import { DEFAULT_CONFIG, type Config } from '@/lib/money';
import type { Barber } from '@/lib/types';
import { BarberSheet } from '@/components/BarberSheet';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const [{ data: b }, { data: cfg }, user] = await Promise.all([
    sb.from('barbers').select('*').eq('id', id).maybeSingle(),
    sb.from('platform_config').select('*').eq('id', 1).maybeSingle(),
    currentUser(),
  ]);
  if (!b || !b.listed) notFound();
  return <BarberSheet initial={b as Barber} config={(cfg as Config) ?? DEFAULT_CONFIG} loggedIn={!!user} />;
}
