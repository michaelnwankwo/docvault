import type { Metadata } from "next";
import { PitchDeck } from "@/components/pitch/pitch-deck";

/**
 * Unlisted judge/investor pitch deck — intentionally absent from all
 * navigation, footers, and sitemaps; reachable only via direct URL.
 */
export const metadata: Metadata = {
  title: "Pitch Deck",
  robots: { index: false, follow: false },
};

export default function PitchPage() {
  return <PitchDeck />;
}
