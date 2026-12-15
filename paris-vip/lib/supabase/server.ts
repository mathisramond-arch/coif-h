import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

/** Client lié à l'utilisateur connecté (respecte la sécurité RLS). */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* appelé depuis un composant serveur */ } },
    },
  });
}

/** Client administrateur (clé secrète) : uniquement côté serveur, après avoir vérifié les droits. */
export const supabaseAdmin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export type Me = { id: string; email: string; isAdmin: boolean; isVip: boolean; vipUntil: string | null; status: string | null; hasCustomer: boolean };

/** L'utilisateur connecté et ses droits, ou null. */
export async function me(): Promise<Me | null> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await supabaseAdmin().from('profiles')
    .select('is_admin, sub_status, vip_until, stripe_customer_id').eq('id', data.user.id).maybeSingle();
  const isVip = !!p && ['active', 'trialing'].includes(p.sub_status ?? '') && !!p.vip_until && new Date(p.vip_until) > new Date();
  return {
    id: data.user.id, email: data.user.email ?? '', isAdmin: !!p?.is_admin, isVip,
    vipUntil: p?.vip_until ?? null, status: p?.sub_status ?? null, hasCustomer: !!p?.stripe_customer_id,
  };
}
