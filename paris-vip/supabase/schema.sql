-- Paris VIP : schéma de la base de données
-- À coller une seule fois dans Supabase > SQL Editor > New query > Run.

-- ============ Profils (un par compte) ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_admin boolean not null default false,
  stripe_customer_id text,
  stripe_subscription_id text,
  sub_status text,            -- statut Stripe : active, trialing, past_due, canceled...
  vip_until timestamptz,      -- fin de la période payée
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

create or replace function public.is_vip() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and sub_status in ('active', 'trialing') and vip_until > now()
  )
$$;

create or replace function public.paris_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;

alter table public.profiles enable row level security;
drop policy if exists "profil: lecture" on public.profiles;
create policy "profil: lecture" on public.profiles for select using (id = auth.uid() or public.is_admin());
-- Aucune écriture possible depuis le navigateur : seul le serveur (Stripe) donne l'accès VIP.

-- ============ Paris ============
create table if not exists public.tips (
  id uuid primary key default gen_random_uuid(),
  day date not null default public.paris_today(),
  kind text not null check (kind in ('safe', 'fun')),
  sport text not null default 'Football',
  competition text not null default '',
  match text not null,
  pick text not null,
  odds numeric(7,2) not null check (odds >= 1),
  kickoff timestamptz,
  analysis text not null default '',
  result text not null default 'en_cours' check (result in ('en_cours', 'gagne', 'perdu', 'rembourse')),
  created_at timestamptz not null default now()
);
create index if not exists tips_day_idx on public.tips (day desc);

alter table public.tips enable row level security;
drop policy if exists "paris: lecture" on public.tips;
-- Les paris des jours passés sont publics (historique) ; ceux du jour et à venir : VIP ou admin uniquement.
create policy "paris: lecture" on public.tips for select
  using (day < public.paris_today() or public.is_vip() or public.is_admin());

-- Aperçu public des paris du jour, sans le pronostic ni la cote.
create or replace function public.teasers()
returns table (id uuid, day date, kind text, sport text, competition text, kickoff timestamptz)
language sql stable security definer set search_path = public as $$
  select id, day, kind, sport, competition, kickoff from public.tips
  where day >= public.paris_today() order by day, kind desc
$$;
grant execute on function public.teasers() to anon, authenticated;
