import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/Header';
import { ZoneProvider } from '@/components/ZoneContext';
import { Toast } from '@/components/Toast';
import { currentUser, isAdmin } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: "coif'h · barbiers à domicile",
  description: 'Des barbiers vérifiés se déplacent chez vous, autour de Lyon. Commandez, payez, suivez son arrivée.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const admin = user ? await isAdmin(user.id) : false;
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <ZoneProvider>
          <Header loggedIn={!!user} admin={admin} />
          {children}
          <footer><div className="wrap row sp"><span>coif&apos;h · barbiers à domicile</span><a href="/pro">Vous êtes barbier ? Rejoindre coif&apos;h</a></div></footer>
          <Toast />
        </ZoneProvider>
      </body>
    </html>
  );
}
