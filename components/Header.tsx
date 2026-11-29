'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ZONES } from '@/lib/zones';
import { useZone } from './ZoneContext';

export function Header({ loggedIn, admin }: { loggedIn: boolean; admin: boolean }) {
  const path = usePathname();
  const { zone, setZone } = useZone();
  const pro = path.startsWith('/pro');
  const cur = (p: string) => (p === '/' ? path === '/' || path.startsWith('/barbier') : path.startsWith(p)) ? 'page' : undefined;
  return (
    <header className="bar"><div className="wrap">
      <Link className="logo" href={pro ? '/pro' : '/'}>coif&apos;<b>h</b>{pro && <small>Espace barbier</small>}</Link>
      {!pro && (
        <select className="zone" aria-label="Votre quartier" value={zone} onChange={(e) => setZone(e.target.value)}>
          {ZONES.map((z) => <option key={z[0]} value={z[0]}>{z[1]}</option>)}
        </select>
      )}
      <Link className="navlink" href="/" aria-current={cur('/')}>Barbiers</Link>
      <Link className="navlink" href="/commandes" aria-current={cur('/commandes')}>Mes commandes</Link>
      <Link className="navlink" href="/pro" aria-current={cur('/pro')}>Espace barbier</Link>
      {admin && <Link className="navlink" href="/admin" aria-current={cur('/admin')}>Admin</Link>}
      {loggedIn
        ? <form action="/auth/signout" method="post"><button className="ghost" style={{ minHeight: 40, padding: '0 14px' }}>Déconnexion</button></form>
        : <Link className="navlink" href="/connexion" aria-current={cur('/connexion')}>Connexion</Link>}
    </div></header>
  );
}
