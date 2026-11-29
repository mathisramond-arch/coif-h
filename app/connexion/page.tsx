'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

function Login() {
  const next = useSearchParams().get('next') || '/';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setErr('Impossible d’envoyer le lien. Vérifiez l’adresse et réessayez.'); else setSent(true);
  }
  return (
    <section className="wrap sec" style={{ maxWidth: 560 }}>
      <h1>Se <i className="it">connecter</i></h1>
      {sent
        ? <p className="meta" style={{ fontSize: 17 }}>Un lien de connexion vient d’être envoyé à <b>{email}</b>. Ouvrez votre boîte mail et cliquez dessus.</p>
        : <form className="form" onSubmit={submit} style={{ marginTop: 24 }}>
            <p className="meta">Pas de mot de passe : on vous envoie un lien par email.</p>
            <div><label htmlFor="em">Email</label><input id="em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {err && <p className="err">{err}</p>}
            <div><button className="acc" type="submit">Recevoir mon lien</button></div>
          </form>}
    </section>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
