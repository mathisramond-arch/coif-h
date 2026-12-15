'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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
    if (error) setErr('Impossible d’envoyer le lien. Vérifie l’adresse et réessaie.'); else setSent(true);
  }
  return (
    <section className="sec"><div className="wrap" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: 'clamp(36px,5vw,56px)' }}>Connexion</h1>
      {sent
        ? <p className="meta" style={{ fontSize: 17 }}>Un lien de connexion vient d’être envoyé à <b>{email}</b>. Ouvre ta boîte mail et clique dessus.</p>
        : <form className="form" onSubmit={submit} style={{ marginTop: 24 }}>
            <p className="meta" style={{ margin: 0 }}>Pas de mot de passe : on t’envoie un lien par email. Nouveau ? Le compte se crée tout seul.</p>
            <div><label htmlFor="em">Email</label><input id="em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {err && <p className="err" style={{ margin: 0 }}>{err}</p>}
            <div><button className="gold" type="submit">Recevoir mon lien</button></div>
          </form>}
    </div></section>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
