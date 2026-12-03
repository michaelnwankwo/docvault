import Image from "next/image";

export type AppLogoVariant = "full" | "mark";

/**
 * Canonical DOCvault brand mark — single source of truth for every logo
 * slot (app shell, auth, pitch deck, error pages). Assets are generated
 * from the official logo master in /public/brand/.
 *
 * - variant "full": shield + vault dial + DOCvault wordmark (standalone use)
 * - variant "mark": shield + vault dial only (pair with adjacent name text)
 * - tone "white": white knockout for royal-blue backgrounds
 */
export function AppLogo({
  variant = "full",
  tone = "color",
  className,
  priority = false,
  sizes,
}: {
  variant?: AppLogoVariant;
  tone?: "color" | "white";
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const isMark = variant === "mark";
  const src = isMark
    ? tone === "white"
      ? "/brand/logo-mark-white.png"
      : "/brand/logo-mark.png"
    : tone === "white"
      ? "/brand/logo-full-white.png"
      : "/brand/logo-full.png";

  return (
    <Image
      src={src}
      alt={isMark ? "" : "DOCvault"}
      width={isMark ? 512 : 417}
      height={isMark ? 512 : 417}
      priority={priority}
      sizes={sizes ?? (isMark ? "40px" : "(max-width: 640px) 112px, 160px")}
      className={className ?? (isMark ? "h-10 w-10" : "h-28 w-auto sm:h-40")}
    />
  );
}
