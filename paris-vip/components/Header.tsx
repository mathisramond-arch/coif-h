'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SITE_NAME } from '@/lib/site';

export function Header({ loggedIn, admin, vip }: { loggedIn: boolean; admin: boolean; vip: boolean }) {
  const path = usePathname();
  const cur = (p: string) => ((p === '/' ? path === '/' : path.startsWith(p)) ? 'page' : undefined);
  const [a, b] = SITE_NAME.split(' ');
  return (
    <header className="bar"><div className="wrap">
      <Link className="logo" href="/">{a} <b>{b}</b></Link>
      <Link className="navlink" href="/" aria-current={cur('/')}>Paris du jour</Link>
      <Link className="navlink" href="/compte" aria-current={cur('/compte')}>{vip ? <>Mon compte <span className="badge vip">VIP</span></> : 'Devenir VIP'}</Link>
      {admin && <Link className="navlink" href="/admin" aria-current={cur('/admin')}>Admin</Link>}
      {loggedIn
        ? <form action="/auth/signout" method="post"><button className="ghost small">Déconnexion</button></form>
        : <Link className="navlink" href="/connexion" aria-current={cur('/connexion')}>Connexion</Link>}
    </div></header>
  );
}
