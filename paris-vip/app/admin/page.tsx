import { redirect } from 'next/navigation';
import { me, supabaseAdmin } from '@/lib/supabase/server';
import { AdminPanel } from '@/components/AdminPanel';
import { PRICE_CENTS, type Tip } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await me();
  if (!user) redirect('/connexion?next=/admin');
  if (!user.isAdmin) redirect('/');
  const db = supabaseAdmin();
  const [{ data: tips }, { count }] = await Promise.all([
    db.from('tips').select('*').order('day', { ascending: false }).order('kind', { ascending: false }).limit(120),
    db.from('profiles').select('id', { count: 'exact', head: true }).in('sub_status', ['active', 'trialing']).gt('vip_until', new Date().toISOString()),
  ]);
  const vips = count ?? 0;
  return (
    <section className="sec"><div className="wrap">
      <h1 style={{ fontSize: 'clamp(36px,5vw,56px)' }}>Admin</h1>
      <div className="stats">
        <div><div className="note">Abonnés VIP actifs</div><div className="stat">{vips}</div></div>
        <div><div className="note">Revenu mensuel estimé</div><div className="stat">{((vips * PRICE_CENTS) / 100).toFixed(2).replace('.', ',')} €</div></div>
      </div>
      <AdminPanel initial={(tips ?? []) as Tip[]} />
    </div></section>
  );
}
