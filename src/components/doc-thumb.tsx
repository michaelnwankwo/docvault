"use client";

import * as React from "react";
import { FileText, Loader2 } from "lucide-react";
import { getBackend } from "@/lib/data/storage";
import { cn } from "@/lib/utils";

/**
 * Lazily resolves a stored document image (works for both backends).
 * Renders a calm placeholder until the bytes arrive — never throws.
 */
export function DocThumb({
  refPath,
  alt,
  className,
}: {
  refPath: string;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    setUrl(null);
    setFailed(false);
    (async () => {
      try {
        const backend = await getBackend();
        const img = await backend.getImage(refPath);
        if (!alive) {
          URL.revokeObjectURL(img.url);
          return;
        }
        objectUrl = img.url;
        setUrl(img.url);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [refPath]);

  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-secondary", className)}>
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- blob/signed URLs are not next/image compatible
        <img src={url} alt={alt} className="h-full w-full object-cover" />
      ) : failed ? (
        <FileText className="h-6 w-6 text-muted-foreground" />
      ) : (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}
