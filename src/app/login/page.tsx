"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Loader2, Mail, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { APP_NAME } from "@/lib/constants";
import { setLocalSession } from "@/lib/pin";
import { isSupabaseConfigured, getSupabaseBrowserClient } from "@/lib/supabase/client";
import { buildAuthCallbackUrl, sanitizeNextPath } from "@/lib/auth-redirect";
import { forceLocalMode, getBackend, isForcedLocal } from "@/lib/data/storage";
import { resetDemoVault, seedDemoVault } from "@/lib/demo";
import { resolveSession } from "@/lib/session";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Separator } from "@/components/ui";

const DEMO_USER = {
  userId: "demo-user",
  email: "adaeze.okonkwo@student.unilag.edu.ng",
  fullName: "Adaeze Chidinma Okonkwo",
};

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <LoginInner />
    </React.Suspense>
  );
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const autoDemo = params.get("demo") === "1";
  // Post-login destination — sanitized (same-origin relative paths only).
  const nextPath = sanitizeNextPath(params.get("next"));
  const authError = params.get("error") === "auth";

  const [email, setEmail] = React.useState("");
  const [magicSent, setMagicSent] = React.useState(false);
  const [magicError, setMagicError] = React.useState<string | null>(null);
  const [magicBusy, setMagicBusy] = React.useState(false);
  const [demoPhase, setDemoPhase] = React.useState<"idle" | "seeding" | "ready">("idle");
  const [seedProgress, setSeedProgress] = React.useState({ done: 0, total: 25 });
  const [existingSession, setExistingSession] = React.useState(false);
  const supabaseOn = isSupabaseConfigured();

  React.useEffect(() => {
    void (async () => {
      const s = await resolveSession();
      if (s) setExistingSession(true);
    })();
  }, []);

  const enterDemo = React.useCallback(
    async (reset: boolean) => {
      setDemoPhase("seeding");
      // Demo mode is always local-first so the stage demo never depends on network.
      forceLocalMode(true);
      setLocalSession({ ...DEMO_USER, loggedInAt: new Date().toISOString() });
      const backend = await getBackend();
      const existing = await backend.listDocuments();
      if (reset) {
        await resetDemoVault(backend, DEMO_USER.userId, setSeedProgress);
      } else if (existing.length === 0) {
        await seedDemoVault(backend, DEMO_USER.userId, setSeedProgress);
      }
      setDemoPhase("ready");
      router.push("/dashboard");
    },
    [router]
  );

  React.useEffect(() => {
    if (autoDemo && demoPhase === "idle") void enterDemo(false);
  }, [autoDemo, demoPhase, enterDemo]);

  const sendMagicLink = async () => {
    setMagicError(null);
    if (!email.includes("@")) {
      setMagicError("Enter a valid email address.");
      return;
    }
    setMagicBusy(true);
    try {
      const sb = getSupabaseBrowserClient();
      const { error } = await sb.auth.signInWithOtp({
        email,
        // Always the live origin the user is on (prod / preview / LAN) — never
        // a hardcoded host. Lands on /auth/callback which exchanges the PKCE
        // code server-side and forwards to the intended `next` path.
        options: { emailRedirectTo: buildAuthCallbackUrl(window.location.origin, nextPath) },
      });
      if (error) setMagicError(error.message);
      else setMagicSent(true);
    } catch (err) {
      setMagicError(err instanceof Error ? err.message : "Could not send the magic link.");
    } finally {
      setMagicBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 -left-24 h-[28rem] w-[28rem] rounded-full bg-white/5" />
        <div className="relative flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold">{APP_NAME}</div>
            <div className="text-xs text-white/70">Registrar-grade student archive</div>
          </div>
        </div>
        <div className="relative">
          <h2 className="text-3xl font-bold leading-snug">
            Clearance week should not be a national ritual of panic.
          </h2>
          <p className="mt-4 max-w-md text-white/80">
            Every result slip, fee receipt and clearance form — scanned clean, organized by level,
            and ready to export as one official bundle.
          </p>
        </div>
        <div className="relative flex items-center gap-6 text-xs text-white/70">
          <span>🔒 Owner-only access</span>
          <span>📱 Works on low bandwidth</span>
          <span>🇳🇬 Built for Nigerian campuses</span>
        </div>
      </div>

      {/* Auth panel */}
      <div className="flex w-full items-center justify-center px-4 py-10 lg:w-1/2">
        <div className="w-full max-w-md space-y-5">
          {existingSession && (
            <Card className="border-primary/30 bg-accent/50">
              <CardContent className="flex items-center justify-between p-4">
                <div className="text-sm">
                  <div className="font-medium">You&apos;re already signed in</div>
                  <div className="text-muted-foreground">Your vault is one tap away.</div>
                </div>
                <Button onClick={() => router.push(nextPath)}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          )}

          <div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to your vault, or jump straight into the live demo.
            </p>
          </div>

          {authError && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              That sign-in link failed or expired (or was opened on a different
              browser than the one that requested it). Request a fresh link below.
            </div>
          )}

          {/* Magic link */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4 text-primary" />
                Email Magic Link {supabaseOn ? "" : "(demo server off)"}
              </CardTitle>
              <CardDescription>
                We&apos;ll email you a secure one-time sign-in link.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {magicSent ? (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  ✅ Magic link sent to <span className="font-medium">{email}</span>. Open it on this
                  device to continue.
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Student email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@student.unilag.edu.ng"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && supabaseOn) void sendMagicLink();
                      }}
                      disabled={!supabaseOn}
                    />
                  </div>
                  {magicError && <p className="text-sm text-destructive">{magicError}</p>}
                  <Button
                    className="w-full"
                    onClick={() => void sendMagicLink()}
                    disabled={!supabaseOn || magicBusy}
                  >
                    {magicBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Send magic link
                  </Button>
                  {!supabaseOn && (
                    <p className="text-xs text-muted-foreground">
                      Supabase credentials are not configured on this build — use Demo Mode below, or
                      add keys to <code className="rounded bg-secondary px-1">.env.local</code>.
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs uppercase text-muted-foreground">or</span>
            <Separator className="flex-1" />
          </div>

          {/* Demo mode */}
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Zap className="h-4 w-4 text-primary" />
                One-Click Demo Vault
              </CardTitle>
              <CardDescription>
                Instant access to a fully seeded vault — 25 realistic Nigerian student documents
                across 100L–500L. Perfect for the live stage demo.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {demoPhase === "seeding" ? (
                <div className="space-y-2 rounded-md border bg-secondary/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Preparing your demo vault…
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{
                        width: `${Math.round((seedProgress.done / Math.max(seedProgress.total, 1)) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {seedProgress.done} / {seedProgress.total} documents scanned and filed
                  </div>
                </div>
              ) : (
                <Button className="w-full" size="lg" onClick={() => void enterDemo(false)}>
                  <Sparkles className="h-4 w-4" />
                  Enter Demo Vault
                </Button>
              )}
              <Button variant="outline" className="w-full" onClick={() => void enterDemo(true)}>
                Reset & reload demo records
              </Button>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to keep student records private and secure.{" "}
            <Link href="/" className="underline underline-offset-2">
              Back to home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
