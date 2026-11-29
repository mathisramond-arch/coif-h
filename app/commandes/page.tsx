import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';
import { MyOrders } from '@/components/MyOrders';

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect('/connexion?next=/commandes');
  return <section className="wrap sec"><h2>Mes commandes</h2><MyOrders userId={user.id} /></section>;
}
