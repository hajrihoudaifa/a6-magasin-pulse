-- ============================================================
-- A6 MAGASIN — BASE DE DONNÉES CLOUD GRATUITE (SUPABASE)
-- À exécuter une seule fois dans : Supabase → SQL Editor → New query → Run
-- ============================================================

-- 1. Code administrateur maître (haché SHA-256)
create table if not exists public.a6_admin (
  id text primary key,
  hash text not null,
  updated_at timestamptz default now()
);

-- 2. Codes d'accès nominatifs générés par l'administrateur
-- Sécurité : seul le hachage SHA-256 est conservé (jamais le code en clair).
-- « hint » ne contient que les 4 derniers caractères pour identifier un code.
create table if not exists public.a6_access_codes (
  id text primary key,
  hint text not null default '',
  hash text not null unique,
  label text not null,
  employee_name text,
  role text not null default 'user',
  active boolean not null default true,
  created_at timestamptz default now(),
  expires_at timestamptz,
  max_uses integer not null default 0,
  used_count integer not null default 0,
  last_used timestamptz
);
alter table public.a6_access_codes drop column if exists code;
alter table public.a6_access_codes add column if not exists hint text not null default '';
create index if not exists a6_access_codes_hash_idx on public.a6_access_codes (hash);

-- 3. Sessions actives
create table if not exists public.a6_sessions (
  token_hash text primary key,
  role text not null,
  name text not null,
  label text,
  issued_at timestamptz default now(),
  expires_at timestamptz not null
);

-- 4. État partagé de l'application (saisies, archives, notes, réglages)
create table if not exists public.a6_app_state (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- 5. Privilèges explicites pour le rôle public (nécessaires à PostgREST / anon)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.a6_admin to anon, authenticated;
grant select, insert, update, delete on public.a6_access_codes to anon, authenticated;
grant select, insert, update, delete on public.a6_sessions to anon, authenticated;
grant select, insert, update, delete on public.a6_app_state to anon, authenticated;

-- 6. Sécurité : activer RLS + policies pour la clé publique (anon)
-- Les codes sont stockés uniquement hachés (SHA-256) : la clé publique ne
-- permet donc pas de lire un code utilisable. Le premier administrateur doit
-- être configuré avant toute mise en production. Pour une sécurité maximale,
-- déplacer la vérification côté serveur (Vercel Function + service_role).
alter table public.a6_admin enable row level security;
alter table public.a6_access_codes enable row level security;
alter table public.a6_sessions enable row level security;
alter table public.a6_app_state enable row level security;

drop policy if exists "a6_admin_all" on public.a6_admin;
create policy "a6_admin_all" on public.a6_admin for all to anon, authenticated using (true) with check (true);

drop policy if exists "a6_codes_all" on public.a6_access_codes;
create policy "a6_codes_all" on public.a6_access_codes for all to anon, authenticated using (true) with check (true);

drop policy if exists "a6_sessions_all" on public.a6_sessions;
create policy "a6_sessions_all" on public.a6_sessions for all to anon, authenticated using (true) with check (true);

drop policy if exists "a6_state_all" on public.a6_app_state;
create policy "a6_state_all" on public.a6_app_state for all to anon, authenticated using (true) with check (true);
