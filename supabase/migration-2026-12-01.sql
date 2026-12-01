-- ============================================================
-- DOCvault — idempotent migration: AI lifecycle + 600L/Postgrad
-- Safe to run on existing databases AND fresh ones.
-- ============================================================

-- 1) Classification lifecycle columns
alter table public.documents add column if not exists ocr_confidence  numeric;
alter table public.documents add column if not exists metadata_source text
  check (metadata_source in ('ai','regex','manual'));
alter table public.documents add column if not exists needs_review boolean not null default false;
alter table public.documents add column if not exists amount_ref   text;
alter table public.documents add column if not exists content_hash text;

-- 2) Level expansion: 600L + Postgraduate
alter table public.profiles drop constraint if exists profiles_current_level_check;
alter table public.profiles add constraint profiles_current_level_check
  check (current_level in ('general','100l','200l','300l','400l','500l','600l','postgrad'));

alter table public.documents drop constraint if exists documents_level_check;
alter table public.documents add constraint documents_level_check
  check (level in ('general','100l','200l','300l','400l','500l','600l','postgrad'));

-- 3) Optional duplicate-detection index
create index if not exists documents_content_hash_idx on public.documents(user_id, content_hash);
