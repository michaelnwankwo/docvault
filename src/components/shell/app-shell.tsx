"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Database,
  LayoutDashboard,
  Package,
  ScanLine,
  Settings,
  ShieldCheck,
  CloudUpload,
} from "lucide-react";
import { cn, formatBytes } from "@/lib/utils";
import { APP_NAME, NAV_ITEMS } from "@/lib/constants";
import { useVault } from "@/lib/vault-context";
import { Button } from "@/components/ui";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  layout: LayoutDashboard,
  scan: ScanLine,
  package: Package,
  settings: Settings,
};

function NavLink({
  href,
  label,
  icon,
  active,
  onClick,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  onClick?: () => void;
}) {
  const Icon = ICONS[icon] ?? LayoutDashboard;
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "focus-ring flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "pill-active"
          : "text-muted-foreground hover:bg-secondary/30 hover:text-foreground"
      )}
    >
      <Icon className="h-4.5 w-4.5" />
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { stats, pendingUploads, flushPending } = useVault();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r glass-strong lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">{APP_NAME}</div>
            <div className="text-[11px] text-muted-foreground">Student Document Vault</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={isActive(item.href)}
            />
          ))}
          <NavLink
            href="/vault/general"
            label="Browse Vault"
            icon="package"
            active={pathname.startsWith("/vault")}
          />
        </nav>

        <div className="space-y-2 p-4">
          <div className="surface-tile p-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                Storage
              </span>
              <span className="tabular-nums">{formatBytes(stats.storageBytes)}</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <span>
                <span className="tabular-nums">{stats.totalDocs}</span> document{stats.totalDocs === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          {pendingUploads > 0 && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => void flushPending()}>
              <CloudUpload className="h-3.5 w-3.5" />
              Retry {pendingUploads} upload{pendingUploads === 1 ? "" : "s"}
            </Button>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b glass-strong px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">{APP_NAME}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <Link href="/scan">
              <ScanLine className="h-4 w-4" />
              Scan
            </Link>
          </Button>
        </div>
      </header>

      {/* Main */}
      <main className="px-4 pb-24 pt-6 lg:ml-60 lg:px-8 lg:pb-10">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 flex rounded-lg border glass-strong px-1.5 py-1 lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "focus-ring flex flex-1 flex-col items-center gap-1 rounded-full px-2 py-2 text-[11px] font-medium",
                active ? "pill-active" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label === "Clearance Bundles" ? "Bundles" : item.label === "Scan Studio" ? "Scan" : item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
