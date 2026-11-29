import { notFound } from 'next/navigation';
import { currentUser, isAdmin, supabaseAdmin } from '@/lib/supabase/server';
import { AdminPanel } from '@/components/AdminPanel';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const user = await currentUser();
  if (!user || !(await isAdmin(user.id))) notFound();
  const db = supabaseAdmin();
  const [apps, orders, subs, cfg, barbers] = await Promise.all([
    db.from('barber_applications').select('*').order('created_at', { ascending: false }),
    db.from('orders').select('*').neq('status', 'a_payer').order('created_at', { ascending: false }).limit(500),
    db.from('subscription_payments').select('*').order('paid_at', { ascending: false }).limit(500),
    db.from('platform_config').select('*').eq('id', 1).single(),
    db.from('barbers').select('id, display_name, online, listed'),
  ]);
  return <section className="wrap sec"><AdminPanel apps={apps.data ?? []} orders={orders.data ?? []} subs={subs.data ?? []} config={cfg.data} barbers={barbers.data ?? []} /></section>;
}
