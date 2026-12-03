import Link from "next/link";
import { AppLogo } from "@/components/branding/app-logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F8FAFC] px-6 text-center">
      <AppLogo variant="full" priority className="h-24 w-auto" />
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Page not found</h1>
        <p className="mt-2 text-sm text-[#475569]">
          That page isn&apos;t part of the vault. Let&apos;s get you back to your documents.
        </p>
      </div>
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
      >
        Back to my vault
      </Link>
    </main>
  );
}
