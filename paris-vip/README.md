# Pronos VIP · un Safe et un Fun chaque jour

Site Next.js + Supabase + Stripe, à héberger sur Vercel (projet séparé de coif'h).

- **Visiteurs** : voient qu'il y a un Safe et un Fun aujourd'hui (sport, compétition, heure) mais pas le match, le pronostic ni la cote. Ils voient tout l'historique des jours passés et le bilan (réussite, bénéfice, ROI).
- **VIP** (9,99 €/mois, Stripe Billing) : voient les paris du jour en entier. Ils peuvent résilier depuis « Mon compte ».
- **Admin** (`/admin`) : publier le Safe et le Fun, marquer Gagné / Perdu / Remboursé, voir le nombre d'abonnés.

La protection est faite par la base de données (Supabase RLS) : un non-abonné ne peut pas lire les paris du jour, même en bidouillant le site.

Nom et prix : dans `lib/site.ts`.

## Mise en place
1. **Supabase** : crée un nouveau projet, puis SQL Editor → coller `supabase/schema.sql` → Run.
   Authentication → URL Configuration : mets l'adresse du site dans *Site URL* et `https://TON-DOMAINE/auth/callback` dans *Redirect URLs*.
2. **Vercel** : Add New → Project → ce dépôt, avec **Root Directory = `paris-vip`**. Ajoute les variables listées dans `.env.example`. **Ne jamais mettre les clés dans le code.**
3. **Stripe** : webhook vers `https://TON-DOMAINE/api/stripe/webhook` avec les événements `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copie son secret dans `STRIPE_WEBHOOK_SECRET`.
   Active aussi le portail client (Settings → Billing → Customer portal) pour que les abonnés puissent résilier.
4. **Devenir admin** : connecte-toi une première fois sur le site, puis dans Supabase SQL Editor :
   `update public.profiles set is_admin = true where email = 'ton-email';`

## Chaque jour
Va sur `/admin`, publie le Safe puis le Fun. Le lendemain, marque les résultats : ils passent automatiquement dans l'historique public.
