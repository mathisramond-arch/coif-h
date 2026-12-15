import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/Header';
import { me } from '@/lib/supabase/server';
import { SITE_NAME, PRICE_LABEL } from '@/lib/site';

export const metadata: Metadata = {
  title: `${SITE_NAME} · un Safe et un Fun chaque jour`,
  description: `Chaque jour, deux pronostics : un Safe et un Fun. Accès VIP à ${PRICE_LABEL} par mois, sans engagement.`,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await me();
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Header loggedIn={!!user} admin={!!user?.isAdmin} vip={!!user?.isVip} />
        <main>{children}</main>
        <div className="warn"><div className="wrap">
          <b>Interdit aux moins de 18 ans.</b> Les jeux d’argent et de hasard peuvent être dangereux : pertes d’argent, conflits familiaux, addiction…
          Retrouvez nos conseils sur joueurs-info-service.fr (09 74 75 13 13, appel non surtaxé). Les pronostics sont des avis, pas des garanties de gain :
          ne misez jamais plus que ce que vous pouvez vous permettre de perdre.
        </div></div>
        <footer><div className="wrap row sp"><span>{SITE_NAME}</span><span>Abonnement sans engagement, résiliable en un clic.</span></div></footer>
      </body>
    </html>
  );
}
