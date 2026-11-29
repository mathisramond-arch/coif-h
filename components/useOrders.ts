'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { Order } from '@/lib/types';

/** Liste des commandes en direct (client ou barbier selon la colonne). */
export function useOrders(column: 'client_id' | 'barber_id', userId: string) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from('orders').select('*').eq(column, userId).neq('status', 'a_payer').order('created_at', { ascending: false }).limit(100);
    setOrders((data as Order[]) ?? []);
  }, [column, userId]);
  useEffect(() => {
    load();
    const sb = supabaseBrowser();
    const ch = sb.channel('orders-' + column).on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `${column}=eq.${userId}` }, load).subscribe();
    const t = setInterval(load, 30000);
    return () => { sb.removeChannel(ch); clearInterval(t); };
  }, [load, column, userId]);
  return { orders, reload: load };
}

export async function orderAction(id: string, action: string, extra: Record<string, unknown> = {}) {
  const r = await fetch(`/api/orders/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) alertMsg(j.error || 'Action impossible.');
  return r.ok;
}
function alertMsg(m: string) { console.warn(m); if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('coifh-toast', { detail: m })); }
