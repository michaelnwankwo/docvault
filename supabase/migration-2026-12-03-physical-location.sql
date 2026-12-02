-- ============================================================
-- DOCvault — idempotent migration: hardcopy / physical storage location
-- Adds documents.physical_location (e.g. "Blue Flat File — Top Drawer").
-- Safe to run on existing databases AND fresh ones.
--
-- Until this runs, the app degrades gracefully: writes retry once without
-- the column (see src/lib/data/supabase-backend.ts), so nothing breaks —
-- but hardcopy locations are not persisted on the remote until applied.
-- ============================================================

alter table public.documents add column if not exists physical_location text;
