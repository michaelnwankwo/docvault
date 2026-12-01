# DOCvault 📚🔒
**Registrar-grade, level-organized student document vault & clearance infrastructure for Nigerian universities.**

*Your Academic Life, Structured by Level. Built for Clearance Week.*

---

## What it does
- **Snap-Scan-to-Clean-Copy Studio** — camera capture (or upload) → 4-point perspective crop → canvas enhancement (histogram stretch, grayscale, brightness/contrast/sharpen) → crisp document. **Original + cleaned copies are both preserved.**
- **Level-by-level vault** — General (JAMB/WAEC/NYSC) plus 100L–700L **scoped to your programme length** (4-year B.Sc → 100L–400L, 5-year B.Eng → 100L–500L, 6-year MBBS → 100L–600L, 7-year Optometry → 100L–700L), each split by semester and category (Results, Fees, Clearance, General Files).
- **OCR + auto-tagging** — one Gemini Flash Vision call extracts text + suggests `{title, level, semester, category, session, matric, tags}`; instant local regex fallback (Nigerian matric + session formats) keeps everything working offline.
- **Clearance Bundle engine** — select docs across levels, drag to reorder, compile one official PDF (pdf-lib) with a generated **DOCvault Cover Sheet** + indexed table of contents.
- **Full-text search** across titles, tags and OCR text (try `"45,000"` or `"CSC 304"`).
- **Privacy** — owner-only data access, 4-digit PIN lock for shared phones (SHA-256 hashed), sign-out-everywhere, JSON data export, hard delete. NDPR-conscious by design.
- **Demo Resilience** — zero-config local vault (IndexedDB) with **25 procedurally generated realistic Nigerian student documents**; Supabase + Gemini light up automatically when `.env.local` is filled.

## Quick start
```bash
npm install
npm run dev          # http://localhost:3000
# or production:
npm run build && npm run start
```

**Zero-config demo:** open `/login` → **One-Click Demo Vault** (or `/login?demo=1`). The vault seeds itself with 25 realistic records (JAMB admission letter, WAEC result, bursary receipts, CSC result slips, SIWES letter, clearance forms…). For the stage: Settings → Demo Controls → *Load / Reset 25 records* is instant recovery.

## Production configuration (`.env.local`)
```bash
NEXT_PUBLIC_SUPABASE_URL=...        # run supabase/schema.sql in the SQL editor first
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
GEMINI_API_KEY=...                  # enables OCR + auto-tagging
GEMINI_MODEL=gemini-2.0-flash
```
- `supabase/schema.sql` — full schema + RLS (owner-only policies) + private `originals/` & `cleaned/` storage buckets.
- **Existing database?** run `supabase/migration-2026-12-01.sql` (AI lifecycle columns) and `supabase/migration-2026-12-02-dept-levels.sql` (`program_track` + 700L) — both idempotent.
- With keys configured and a signed-in user, the app runs **live on Supabase by default** (demo/local mode only via explicit opt-in; Settings → Vault Mode shows the active mode and switches back).
- Without keys, everything still works in local mode; `/api/ocr-tag` returns a graceful regex fallback.

## Architecture
| Layer | Choice |
|---|---|
| Frontend | Next.js 15 (App Router) · TypeScript · Tailwind (blue-minimalist tokens) · lucide-react · shadcn-style primitives |
| State | `VaultProvider` context over a `VaultBackend` interface |
| Storage | **LocalVaultBackend** (IndexedDB) ⇄ **SupabaseVaultBackend** (Postgres + private Storage, signed URLs) — automatic fallback, pending-upload queue with retry |
| Imaging | Pure Canvas: homography warp (8×8 Gaussian solve + bilinear sampling), percentile-stretch enhance, JPEG compression (≤1600px) |
| PDF | jsPDF (single export) · pdf-lib (bundle + cover sheet) |
| OCR | `/api/ocr-tag` → Gemini Flash Vision → JSON metadata; regex extraction fallback |
| Auth | Supabase Magic Link (when configured) + local demo session + 4-digit PIN gate |

## Routes
`/` landing · `/login` auth + demo mode · `/dashboard` KPI strip + level timeline + search · `/vault/[level]` drill-down · `/scan` scan studio · `/document/[id]` inspector · `/bundles` clearance bundle builder · `/settings` profile/security/NDPR + hidden dark-mode toggle + demo controls · `/api/ocr-tag` · `/api/health`

## Scripts
```bash
npm run dev         # development
npm run build       # production build (type-checked)
npm run start       # serve production build
npm run typecheck   # tsc --noEmit
```
