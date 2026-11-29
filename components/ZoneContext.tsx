'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { isZone } from '@/lib/zones';

const Ctx = createContext<{ zone: string; setZone: (z: string) => void }>({ zone: 'lyon3', setZone: () => {} });

export function ZoneProvider({ children }: { children: React.ReactNode }) {
  const [zone, set] = useState('lyon3');
  useEffect(() => { const z = localStorage.getItem('coifh-zone'); if (z && isZone(z)) set(z); }, []);
  const setZone = (z: string) => { set(z); localStorage.setItem('coifh-zone', z); };
  return <Ctx.Provider value={{ zone, setZone }}>{children}</Ctx.Provider>;
}
export const useZone = () => useContext(Ctx);
