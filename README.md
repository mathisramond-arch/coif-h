# coif'h · barbiers à domicile

Site Next.js + Supabase + Stripe, hébergé sur Vercel.

- **Clients** : voient les barbiers en ligne dans leur quartier avec le temps d'arrivée, commandent, paient (Stripe) et suivent la commande en direct.
- **Barbiers** (`/pro`) : candidature → validation par l'admin → abonnement 25 €/mois (Stripe Billing) → compte bancaire (Stripe Connect) → bouton en ligne / hors ligne et gestion des commandes. Nom, prénom, email, téléphone verrouillés après l'envoi.
- **Frais de service** payés par le client : 0,50 € sous 15 €, 0,75 € de 15 à 30 €, 1 € au-delà (modifiables dans l'admin).
- **Admin** (`/admin`) : candidatures, revenus, tarifs.

## Mise en place
1. Supabase : SQL Editor → coller `supabase/schema.sql` → Run.
2. Vercel : importer ce dépôt, ajouter les variables listées dans `.env.example` (Settings → Environment Variables). **Ne jamais mettre les clés dans le code.**
3. Stripe : webhook vers `https://TON-DOMAINE/api/stripe/webhook` (événements `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.*`, `invoice.paid`, et `account.updated` côté comptes connectés).
4. Devenir admin : après une première connexion, dans Supabase SQL Editor :
   `update public.profiles set is_admin = true where email = 'ton-email';`
