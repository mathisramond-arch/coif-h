-- coif'h : schéma de la base de données
-- À coller une seule fois dans Supabase > SQL Editor > New query > Run.

-- ============ Profils (un par compte) ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- ============ Tarifs de la plateforme ============
create table if not exists public.platform_config (
  id int primary key default 1 check (id = 1),
  sub_price_cents int not null default 2500,   -- abonnement barbier : 25 € / mois
  t1_cents int not null default 1500,          -- sous 15 €
  f1_cents int not null default 50,            --   0,50 €
  t2_cents int not null default 3000,          -- de 15 à 30 €
  f2_cents int not null default 75,            --   0,75 €
  f3_cents int not null default 100            -- au-delà : 1 €
);
insert into public.platform_config (id) values (1) on conflict do nothing;

-- ============ Candidatures des barbiers ============
create table if not exists public.barber_applications (
  id uuid primary key references public.profiles(id) on delete cascade,
  first_name text not null,
  last_name text not null,
  email text not null,
  phone text not null,
  since_year int not null check (since_year between 1950 and 2100),
  styles text[] not null default '{}',
  zone text not null,
  radius_km int not null check (radius_km between 1 and 30),
  bio text not null default '',
  photos text[] not null default '{}',
  services jsonb not null default '[]',
  status text not null default 'en_attente' check (status in ('en_attente','approuvee','refusee')),
  reason text,
  created_at timestamptz not null default now()
);

-- ============ Barbiers validés (profil public) ============
create table if not exists public.barbers (
  id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null,          -- verrouillé (prénom + initiale)
  since_year int not null,             -- verrouillé
  styles text[] not null default '{}',
  zone text not null,
  radius_km int not null default 5,
  bio text not null default '',
  photos text[] not null default '{}',
  services jsonb not null default '[]',
  online boolean not null default false,
  listed boolean not null default false, -- abonnement actif + paiements Stripe prêts (géré par le serveur)
  busy_until timestamptz,                -- fin estimée de la prestation en cours (géré par le serveur)
  created_at timestamptz not null default now()
);

-- ============ Infos privées des barbiers (Stripe, abonnement) ============
-- Un barbier ne peut passer « en ligne » que s'il est visible (abonnement + paiements OK).
create or replace function public.barbers_online_guard() returns trigger language plpgsql as $$
begin
  if new.online and not new.listed then new.online := false; end if;
  return new;
end $$;
drop trigger if exists barbers_online_guard on public.barbers;
create trigger barbers_online_guard before insert or update on public.barbers
  for each row execute function public.barbers_online_guard();

create table if not exists public.barber_private (
  id uuid primary key references public.barbers(id) on delete cascade,
  stripe_account_id text,
  charges_enabled boolean not null default false,
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text,
  current_period_end timestamptz
);

create table if not exists public.subscription_payments (
  id text primary key,                 -- id de la facture Stripe
  barber_id uuid references public.barbers(id) on delete set null,
  amount_cents int not null,
  paid_at timestamptz not null default now()
);

-- ============ Commandes ============
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id),
  barber_id uuid not null references public.barbers(id),
  barber_name text not null,
  client_name text not null,
  phone text not null,
  address text not null,
  zone text not null,
  items jsonb not null,
  subtotal_cents int not null,
  fee_cents int not null,
  total_cents int not null,
  duration_min int not null,
  eta_min int not null,
  arrive_at timestamptz,
  status text not null default 'a_payer'
    check (status in ('a_payer','en_attente','acceptee','en_route','sur_place','terminee','refusee','annulee')),
  stripe_session_id text,
  stripe_payment_intent text,
  refunded boolean not null default false,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists orders_client_idx on public.orders(client_id);
create index if not exists orders_barber_idx on public.orders(barber_id);

-- ============ Sécurité (RLS) ============
alter table public.profiles enable row level security;
alter table public.platform_config enable row level security;
alter table public.barber_applications enable row level security;
alter table public.barbers enable row level security;
alter table public.barber_private enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.orders enable row level security;

drop policy if exists "profil: soi-même" on public.profiles;
create policy "profil: soi-même" on public.profiles for select using (id = auth.uid() or public.is_admin());

drop policy if exists "tarifs: lecture publique" on public.platform_config;
create policy "tarifs: lecture publique" on public.platform_config for select using (true);

-- Le barbier crée sa candidature une seule fois, ne peut plus la modifier ensuite.
drop policy if exists "candidature: lire la sienne" on public.barber_applications;
create policy "candidature: lire la sienne" on public.barber_applications for select using (id = auth.uid() or public.is_admin());
drop policy if exists "candidature: créer la sienne" on public.barber_applications;
create policy "candidature: créer la sienne" on public.barber_applications for insert
  with check (id = auth.uid() and status = 'en_attente');

-- Profil public des barbiers : tout le monde peut lire.
drop policy if exists "barbiers: lecture publique" on public.barbers;
create policy "barbiers: lecture publique" on public.barbers for select using (true);
drop policy if exists "barbiers: modifier le sien" on public.barbers;
create policy "barbiers: modifier le sien" on public.barbers for update using (id = auth.uid()) with check (id = auth.uid());
-- Le barbier ne peut modifier QUE ces colonnes (nom, année, "listed" verrouillés) :
revoke update on public.barbers from anon, authenticated;
grant update (styles, zone, radius_km, bio, photos, services, online) on public.barbers to authenticated;

drop policy if exists "privé: soi-même" on public.barber_private;
create policy "privé: soi-même" on public.barber_private for select using (id = auth.uid() or public.is_admin());

drop policy if exists "abonnements: admin" on public.subscription_payments;
create policy "abonnements: admin" on public.subscription_payments for select using (public.is_admin());

-- Commandes : le client voit les siennes, le barbier celles qu'il reçoit (une fois payées), l'admin tout.
-- Les créations et changements d'état passent par le serveur (clé service), jamais directement.
drop policy if exists "commandes: lecture" on public.orders;
create policy "commandes: lecture" on public.orders for select using (
  client_id = auth.uid()
  or (barber_id = auth.uid() and status <> 'a_payer')
  or public.is_admin()
);

-- ============ Temps réel ============
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.barbers;
exception when others then null; end $$;

-- ============ Photos (stockage) ============
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict do nothing;

drop policy if exists "photos: envoyer dans son dossier" on storage.objects;
create policy "photos: envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: supprimer les siennes" on storage.objects;
create policy "photos: supprimer les siennes" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============ Devenir admin ============
-- Une fois connecté une première fois sur le site avec TON email, lance :
-- update public.profiles set is_admin = true where email = 'ton-email@exemple.fr';
