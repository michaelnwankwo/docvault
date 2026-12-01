-- ============================================================
-- DOCvault — idempotent migration: department-driven level scope
-- Adds 700L to level CHECKs + profiles.program_track.
-- Safe to run on existing databases AND fresh ones.
-- ============================================================

-- 1) Programme-length track (auto | 4 | 5 | 6 | 7 | postgrad)
alter table public.profiles add column if not exists program_track text not null default 'auto';

alter table public.profiles drop constraint if exists profiles_program_track_check;
alter table public.profiles add constraint profiles_program_track_check
  check (program_track in ('auto','4','5','6','7','postgrad'));

-- 2) Level expansion: 700L (7-year clinical tracks, e.g. Optometry)
alter table public.profiles drop constraint if exists profiles_current_level_check;
alter table public.profiles add constraint profiles_current_level_check
  check (current_level in ('general','100l','200l','300l','400l','500l','600l','700l','postgrad'));

alter table public.documents drop constraint if exists documents_level_check;
alter table public.documents add constraint documents_level_check
  check (level in ('general','100l','200l','300l','400l','500l','600l','700l','postgrad'));
