-- Goddess Bella — Supabase setup v2 (per-video purchases).
-- Paste this whole file into: Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to run on a fresh project. (If you ran the older setup.sql already, see README "Upgrading".)

-- 1) Profiles: one per login, with a role ('fan' or 'admin')
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text,
  role text not null default 'fan' check (role in ('fan','admin')),
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username) values (new.id, split_part(new.email, '@', 1));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) Content catalogue (titles, prices, teasers: visible to every logged-in member)
create table if not exists public.content (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null default 'pics' check (type in ('pics','video')),
  price numeric(10,2),          -- in euros, e.g. 15 or 12.50
  teaser_path text,             -- file in PUBLIC bucket 'teasers' (blurred/watermarked)
  buy_url text,                 -- optional public link (Clips4Sale etc.)
  created_at timestamptz default now()
);
alter table public.content enable row level security;
drop policy if exists "members read content" on public.content;
create policy "members read content" on public.content for select to authenticated using (true);
drop policy if exists "admins write content" on public.content;
create policy "admins write content" on public.content for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3) The secret part: the actual files. Only paid members (or admins) can read these rows.
create table if not exists public.content_files (
  content_id uuid primary key references public.content on delete cascade,
  vault_path text,              -- file in PRIVATE bucket 'vault'
  external_url text             -- or a link to the full media elsewhere
);
alter table public.content_files enable row level security;

-- 4) Purchases: a member taps Buy -> 'pending'; an admin confirms payment -> 'paid'
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  content_id uuid not null references public.content on delete cascade,
  status text not null default 'pending' check (status in ('pending','paid')),
  created_at timestamptz default now(),
  paid_at timestamptz,
  unique (user_id, content_id)
);
alter table public.purchases enable row level security;

drop policy if exists "read own purchases or admin" on public.purchases;
create policy "read own purchases or admin" on public.purchases
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "member starts pending purchase" on public.purchases;
create policy "member starts pending purchase" on public.purchases
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending' and paid_at is null);
drop policy if exists "admin confirms purchase" on public.purchases;
create policy "admin confirms purchase" on public.purchases
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin or owner removes purchase" on public.purchases;
create policy "admin or owner removes purchase" on public.purchases
  for delete to authenticated using (public.is_admin() or (user_id = auth.uid() and status = 'pending'));

-- Access rule for the secret files: admin, or a PAID purchase of that content
create or replace function public.has_paid(cid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select public.is_admin() or exists (
    select 1 from public.purchases p
    where p.content_id = cid and p.user_id = auth.uid() and p.status = 'paid')
$$;

drop policy if exists "paid members read files" on public.content_files;
create policy "paid members read files" on public.content_files
  for select to authenticated using (public.has_paid(content_id));
drop policy if exists "admins write files" on public.content_files;
create policy "admins write files" on public.content_files
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 5) Public teaser list for the homepage (safe columns only)
create or replace view public.public_items as
  select id, title, type, price, teaser_path, buy_url, created_at from public.content;
grant select on public.public_items to anon, authenticated;

-- 6) Storage: teasers = public, vault = private
insert into storage.buckets (id, name, public) values ('teasers', 'teasers', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('vault', 'vault', false) on conflict (id) do nothing;

drop policy if exists "admins manage teasers" on storage.objects;
create policy "admins manage teasers" on storage.objects for all to authenticated
  using (bucket_id = 'teasers' and public.is_admin())
  with check (bucket_id = 'teasers' and public.is_admin());

drop policy if exists "paid members read vault" on storage.objects;
drop policy if exists "members read vault" on storage.objects;
create policy "paid members read vault" on storage.objects for select to authenticated
  using (bucket_id = 'vault' and (
    public.is_admin() or exists (
      select 1 from public.content_files f
      where f.vault_path = storage.objects.name and public.has_paid(f.content_id))));

drop policy if exists "admins manage vault" on storage.objects;
create policy "admins manage vault" on storage.objects for all to authenticated
  using (bucket_id = 'vault' and public.is_admin())
  with check (bucket_id = 'vault' and public.is_admin());
