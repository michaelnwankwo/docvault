import type { VaultBackend } from "@/lib/data/vault-backend";
import { DEMO_PROFILE, SEED_DOCS } from "@/lib/seed-data";
import { distortForCamera, renderSeedDocument } from "@/lib/seed-images";
import { canvasToBlob } from "@/lib/image-engine";
import { computeContentHash } from "@/lib/classification";
import { extractAmountOrRef } from "@/lib/regex-extract";

export interface SeedProgress {
  done: number;
  total: number;
}

/**
 * Populates the vault with the full demo cohort:
 * realistic Nigerian academic documents, each with a "phone photo"
 * original and a crisp cleaned copy. Runs entirely client-side.
 */
export async function seedDemoVault(
  backend: VaultBackend,
  userId: string,
  onProgress?: (p: SeedProgress) => void
): Promise<number> {
  // Demo seeding is a LOCAL-ONLY operation — never write seed data into a
  // live Supabase vault, even if called by mistake.
  if (backend.mode !== "local") return 0;
  await backend.upsertProfile({ ...DEMO_PROFILE, userId, pinHash: null });

  // Rotating hardcopy locations so the demo shows the physical-location feature.
  const DEMO_HARD_COPY_LOCATIONS = [
    "Blue Flat File — Top Drawer",
    "Hostel Wardrobe Box",
    "Left with Faculty Officer",
    "200L Clearance Folder",
    "Departmental Office Shelf",
    "Personal Document Safe",
  ];
  const total = SEED_DOCS.length;
  let done = 0;
  for (const spec of SEED_DOCS) {
    const cleanCanvas = renderSeedDocument(spec);
    const dirtyCanvas = distortForCamera(cleanCanvas);
    const originalBlob = await canvasToBlob(dirtyCanvas, 0.7);
    const cleanedBlob = await canvasToBlob(cleanCanvas, 0.82);

    await backend.addDocument({
      title: spec.title,
      level: spec.level,
      semester: spec.semester,
      category: spec.category,
      session: spec.session,
      matricNo: spec.matricNo,
      tags: spec.tags,
      ocrText: spec.ocrText,
      issuedOn: spec.issuedOn,
      source: "seed",
      original: originalBlob,
      cleaned: cleanedBlob,
      physicalLocation: DEMO_HARD_COPY_LOCATIONS[done % DEMO_HARD_COPY_LOCATIONS.length],
      // Curated demo data: filed cleanly (regex-grade), never flagged for review.
      amountRef: extractAmountOrRef(spec.ocrText),
      ocrConfidence: 0.93,
      metadataSource: "regex",
      needsReview: false,
      contentHash: await computeContentHash({
        title: spec.title,
        category: spec.category,
        session: spec.session,
        matricNo: spec.matricNo,
        amountRef: extractAmountOrRef(spec.ocrText),
      }),
    });
    done += 1;
    onProgress?.({ done, total });
    // Yield to the UI thread between renders so the progress bar breathes.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  await backend.logEvent("demo_seed_complete", { documents: total });
  return total;
}

export async function resetDemoVault(
  backend: VaultBackend,
  userId: string,
  onProgress?: (p: SeedProgress) => void
): Promise<number> {
  // Guard BEFORE hardReset — a demo reset must never wipe a live Supabase vault.
  if (backend.mode !== "local") return 0;
  await backend.hardReset();
  return seedDemoVault(backend, userId, onProgress);
}
