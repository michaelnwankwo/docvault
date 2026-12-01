"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShieldCheck, Delete } from "lucide-react";
import { resolveSession, type AppSession } from "@/lib/session";
import { hashPin, isPinUnlocked, markPinUnlocked } from "@/lib/pin";
import { getBackend } from "@/lib/data/storage";
import type { Profile } from "@/lib/types";
import { VaultProvider } from "@/lib/vault-context";
import { AppShell } from "@/components/shell/app-shell";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui";
import { APP_NAME } from "@/lib/constants";

/**
 * Auth + privacy gate for every vault page:
 *   session -> profile load -> optional 4-digit PIN unlock -> app shell.
 */
export function VaultGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = React.useState<AppSession | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [phase, setPhase] = React.useState<"loading" | "pin" | "ready">("loading");
  const [pin, setPin] = React.useState("");
  const [pinError, setPinError] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const s = await resolveSession();
      if (!alive) return;
      if (!s) {
        // Preserve the intended destination across the auth round-trip.
        router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
        return;
      }
      setSession(s);
      const backend = await getBackend();
      let p = await backend.getProfile();
      if (!p) {
        p = await backend.upsertProfile({
          userId: s.userId,
          fullName: s.fullName,
          email: s.email,
        });
      }
      if (!alive) return;
      setProfile(p);
      if (p.pinHash && !isPinUnlocked()) {
        setPhase("pin");
      } else {
        setPhase("ready");
      }
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  const submitPin = async (value: string) => {
    if (!profile?.pinHash || value.length !== 4) return;
    const hash = await hashPin(value);
    if (hash === profile.pinHash) {
      markPinUnlocked();
      setPinError(false);
      setPhase("ready");
    } else {
      setPinError(true);
      setPin("");
    }
  };

  const onPinInput = (digit: string) => {
    if (!/^\d$/.test(digit)) return;
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    if (next.length === 4) void submitPin(next);
  };

  if (phase === "loading" || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="text-sm text-muted-foreground">Opening your vault…</p>
        </div>
      </div>
    );
  }

  if (phase === "pin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="w-full max-w-sm animate-scale-in">
          <CardHeader className="items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <CardTitle>Quick PIN</CardTitle>
            <CardDescription>
              {APP_NAME} is locked. Enter your 4-digit PIN to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex h-12 w-11 items-center justify-center rounded-md border bg-secondary/50 text-xl font-semibold"
                >
                  {pin[i] ? "●" : ""}
                </div>
              ))}
            </div>
            {pinError && (
              <p className="text-center text-sm text-destructive">Incorrect PIN. Try again.</p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <Button key={d} variant="outline" className="h-12 text-base" onClick={() => onPinInput(d)}>
                  {d}
                </Button>
              ))}
              <Button variant="ghost" className="h-12" onClick={() => setPin(pin.slice(0, -1))}>
                <Delete className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="h-12 text-base" onClick={() => onPinInput("0")}>
                0
              </Button>
              <Button variant="ghost" className="h-12 text-xs" onClick={() => setPin("")}>
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <VaultProvider userId={session.userId}>
      <AppShell>{children}</AppShell>
    </VaultProvider>
  );
}

/** Tiny keypad input used for setting a PIN in Settings. */
export function PinSetupInput({ onComplete }: { onComplete: (pin: string) => void }) {
  const [pin, setPin] = React.useState("");
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <Input
      ref={ref}
      inputMode="numeric"
      maxLength={4}
      placeholder="4-digit PIN"
      value={pin}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
        setPin(digits);
        if (digits.length === 4) onComplete(digits);
      }}
      className="max-w-[160px] tracking-[0.5em]"
    />
  );
}
