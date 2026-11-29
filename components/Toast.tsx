'use client';
import { useEffect, useState } from 'react';
export function Toast() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => { setMsg((e as CustomEvent).detail); clearTimeout(t); t = setTimeout(() => setMsg(''), 3400); };
    window.addEventListener('coifh-toast', on);
    return () => window.removeEventListener('coifh-toast', on);
  }, []);
  return <div className={`toast ${msg ? 'on' : ''}`} role="status">{msg}</div>;
}
export const toast = (m: string) => window.dispatchEvent(new CustomEvent('coifh-toast', { detail: m }));
