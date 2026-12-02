-- ============================================================
-- DOCvault — Supabase schema (Postgres) + Row-Level Security
-- Run in the Supabase SQL editor. Safe to re-run (idempotent-ish).
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- profiles ----------
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  full_name    text not null default '',
  matric_no    text not null default '',
  university   text not null default '',
  faculty      text not null default '',
  department   text not null default '',
  current_level text not null default '100l'
               check (current_level in ('general','100l','200l','300l','400l','500l','600l','700l','postgrad')),
  -- Programme-length track for department-driven level resolution.
  program_track text not null default 'auto'
               check (program_track in ('auto','4','5','6','7','postgrad')),
  email        text not null default '',
  created_at   timestamptz not null default now()
);

-- ---------- documents ----------
create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  title        text not null,
  level        text not null check (level in ('general','100l','200l','300l','400l','500l','600l','700l','postgrad')),
  semester     text not null check (semester in ('general','first','second')),
  category     text not null check (category in ('results','fees','clearance','general')),
  session      text,
  matric_no    text,
  tags         text[] not null default '{}',
  ocr_text     text not null default '',
  issued_on    date,
  source       text not null default 'upload' check (source in ('camera','upload','seed')),
  original_path text not null,
  cleaned_path  text not null,
  size_bytes   bigint not null default 0,
  verified     boolean not null default false,
  -- AI classification lifecycle (Suggestion State Machine)
  ocr_confidence  numeric,
  metadata_source text check (metadata_source in ('ai','regex','manual')),
  needs_review    boolean not null default false,
  amount_ref      text,
  content_hash    text,
  physical_location text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists documents_user_idx on public.documents(user_id);
create index if not exists documents_level_idx on public.documents(user_id, level);
create index if not exists documents_search_idx on public.documents
  using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(ocr_text,'') || ' ' || coalesce(array_to_string(tags,' '),'')));

-- ---------- bundles ----------
create table if not exists public.bundles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  items       jsonb not null default '[]',
  pdf_path    text,
  created_at  timestamptz not null default now()
);

create index if not exists bundles_user_idx on public.bundles(user_id);

-- ---------- usage_events (traction metrics) ----------
create table if not exists public.usage_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  event       text not null,
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists usage_events_user_idx on public.usage_events(user_id);

-- ---------- updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists documents_updated_at on public.documents;
create trigger documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ============================================================
-- Row-Level Security — every row is strictly owner-only.
-- ============================================================
alter table public.profiles     enable row level security;
alter table public.documents    enable row level security;
alter table public.bundles      enable row level security;
alter table public.usage_events enable row level security;

drop policy if exists "profiles_owner" on public.profiles;
create policy "profiles_owner" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "documents_owner" on public.documents;
create policy "documents_owner" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "bundles_owner" on public.bundles;
create policy "bundles_owner" on public.bundles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "usage_events_owner" on public.usage_events;
create policy "usage_events_owner" on public.usage_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- Private storage buckets for document images.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('originals', 'originals', false), ('cleaned', 'cleaned', false)
on conflict (id) do nothing;

drop policy if exists "storage_owner_originals" on storage.objects;
create policy "storage_owner_originals" on storage.objects
  for all using (bucket_id in ('originals','cleaned') and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id in ('originals','cleaned') and auth.uid()::text = (storage.foldername(name))[1]);
