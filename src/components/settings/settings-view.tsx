"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Cloud,
  Database,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useVault } from "@/lib/vault-context";
import { forceLocalMode, getBackend, resetBackend } from "@/lib/data/storage";
import { hashPin, isValidPin } from "@/lib/pin";
import { resolveSession, signOutAll } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { resetDemoVault } from "@/lib/demo";
import type { Level, ProgramTrack } from "@/lib/types";
import { coerceLevel } from "@/lib/types";
import { LEVEL_META } from "@/lib/constants";
import { coerceProgramTrack, PROGRAM_TRACKS, PROGRAM_TRACK_META, programLevelsForProfile } from "@/lib/programs";
import { downloadBlob, formatBytes } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Separator,
  Switch,
} from "@/components/ui";

export function SettingsView() {
  const router = useRouter();
  const { profile, stats, mode, saveProfile, logEvent } = useVault();

  const [profileForm, setProfileForm] = React.useState({
    fullName: "",
    matricNo: "",
    university: "",
    faculty: "",
    department: "",
    currentLevel: "100l" as Level,
    programTrack: "auto" as ProgramTrack,
  });
  const [pinValue, setPinValue] = React.useState("");
  const [pinMsg, setPinMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [seedProgress, setSeedProgress] = React.useState({ done: 0, total: 25 });

  // next-themes: avoid hydration mismatch — render toggle only after mount.
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (!profile) return;
    setProfileForm({
      fullName: profile.fullName ?? "",
      matricNo: profile.matricNo ?? "",
      university: profile.university ?? "",
      faculty: profile.faculty ?? "",
      department: profile.department ?? "",
      // Coerce at the UI boundary too — legacy/local records may predate these
      // fields or hold out-of-range values.
      currentLevel: coerceLevel(profile.currentLevel, "100l"),
      programTrack: coerceProgramTrack(profile.programTrack),
    });
  }, [profile]);

  // Live level scope as the form is edited — the override preview updates instantly.
  const formLevels = React.useMemo(
    () =>
      programLevelsForProfile({
        department: profileForm.department,
        faculty: profileForm.faculty,
        programTrack: profileForm.programTrack,
      }),
    [profileForm.department, profileForm.faculty, profileForm.programTrack]
  );
  const currentLevelOptions = formLevels.includes(profileForm.currentLevel)
    ? formLevels
    : [...formLevels, profileForm.currentLevel];
  const supabaseOn = isSupabaseConfigured();

  const saveProfileForm = async () => {
    setBusy("profile");
    try {
      await saveProfile({ ...profileForm });
      await logEvent("profile_updated");
      setNotice("Profile saved ✅");
    } catch {
      setNotice("Could not save profile — try again.");
    } finally {
      setBusy(null);
    }
  };

  const savePin = async () => {
    if (!isValidPin(pinValue)) {
      setPinMsg("PIN must be exactly 4 digits.");
      return;
    }
    setBusy("pin");
    try {
      const pinHash = await hashPin(pinValue);
      await saveProfile({ pinHash });
      setPinValue("");
      setPinMsg("PIN updated. It guards this app on shared phones.");
    } catch {
      setPinMsg("Could not update PIN — try again.");
    } finally {
      setBusy(null);
    }
  };

  const removePin = async () => {
    setBusy("pin");
    try {
      await saveProfile({ pinHash: null });
      setPinMsg("PIN removed. Your vault will open without a lock.");
    } finally {
      setBusy(null);
    }
  };

  const exportData = async () => {
    setBusy("export");
    try {
      const backend = await getBackend();
      const payload = await backend.exportAll();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      downloadBlob(blob, `docvault-export-${new Date().toISOString().slice(0, 10)}.json`);
      await logEvent("data_exported");
      setNotice("Export downloaded ✅ (includes all documents as base64 images)");
    } catch {
      setNotice("Export failed — try again.");
    } finally {
      setBusy(null);
    }
  };

  const hardDelete = async () => {
    const confirmed = window.confirm(
      "⚠️ This permanently deletes EVERY document, bundle and profile record in this vault. This cannot be undone.\n\nType-confirmed action: press OK to delete everything."
    );
    if (!confirmed) return;
    setBusy("delete");
    try {
      const backend = await getBackend();
      await backend.hardReset();
      await signOutAll();
      router.push("/login");
    } catch {
      setNotice("Delete failed — try again.");
      setBusy(null);
    }
  };

  const resetDemo = async () => {
    setBusy("demo");
    try {
      const backend = await getBackend();
      await resetDemoVault(backend, profile?.userId ?? "demo-user", setSeedProgress);
      setNotice("Demo records reloaded — 25 documents restored ✅");
    } catch {
      setNotice("Demo reset failed — try again.");
    } finally {
      setBusy(null);
    }
  };

  /** Explicit exit from demo/local mode into the live Supabase vault. */
  const exitDemoToLive = async () => {
    setBusy("mode");
    try {
      forceLocalMode(false);
      resetBackend();
      const s = await resolveSession();
      if (s && s.kind === "supabase") {
        window.location.reload();
        return;
      }
      router.push("/login");
    } catch {
      setNotice("Could not switch vault mode — try again.");
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Profile, security & privacy controls, preferences and demo tools.
        </p>
      </div>

      {notice && (
        <div className="rounded-md border border-primary/30 bg-accent px-4 py-2.5 text-sm">{notice}</div>
      )}

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-primary" />
            Student Profile
          </CardTitle>
          <CardDescription>Appears on your Clearance Bundle cover sheets.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                placeholder="Adaeze Chidinma Okonkwo"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="matric">Matric number</Label>
              <Input
                id="matric"
                value={profileForm.matricNo}
                onChange={(e) => setProfileForm({ ...profileForm, matricNo: e.target.value })}
                placeholder="19/0401/025"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="university">University</Label>
              <Input
                id="university"
                value={profileForm.university}
                onChange={(e) => setProfileForm({ ...profileForm, university: e.target.value })}
                placeholder="University of Lagos"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="faculty">Faculty</Label>
              <Input
                id="faculty"
                value={profileForm.faculty}
                onChange={(e) => setProfileForm({ ...profileForm, faculty: e.target.value })}
                placeholder="Faculty of Science"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                value={profileForm.department}
                onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                placeholder="Computer Engineering"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Programme length</Label>
              <select
                value={profileForm.programTrack}
                onChange={(e) => setProfileForm({ ...profileForm, programTrack: e.target.value as ProgramTrack })}
                className="focus-ring h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {PROGRAM_TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {PROGRAM_TRACK_META[t]?.label ?? t}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {PROGRAM_TRACK_META[profileForm.programTrack]?.hint ??
                  "Sets how many years your programme runs so the vault shows the right levels."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Current level</Label>
              <select
                value={profileForm.currentLevel}
                onChange={(e) => setProfileForm({ ...profileForm, currentLevel: e.target.value as Level })}
                className="focus-ring h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {currentLevelOptions.map((l) => (
                  <option key={l} value={l}>
                    {LEVEL_META[l]?.label ?? l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="rounded-md bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
            📚 Levels in your vault:{" "}
            <span className="font-medium text-foreground">
              {formLevels.map((l) => LEVEL_META[l]?.short ?? l).join(" · ")}
            </span>{" "}
            — scoped to your programme length. Unrecognized programme? Pick the override above.
          </div>
          <Button onClick={() => void saveProfileForm()} disabled={busy === "profile"}>
            {busy === "profile" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save profile
          </Button>
        </CardContent>
      </Card>

      {/* Security & privacy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Security & Privacy (NDPR-conscious)
          </CardTitle>
          <CardDescription>
            Owner-only access, PIN lock for shared phones, and full control over your data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* PIN */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5" /> 4-Digit App PIN
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                inputMode="numeric"
                maxLength={4}
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="••••"
                className="w-28 tracking-[0.4em]"
              />
              <Button onClick={() => void savePin()} disabled={busy === "pin" || pinValue.length !== 4}>
                {busy === "pin" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {profile?.pinHash ? "Change PIN" : "Set PIN"}
              </Button>
              {profile?.pinHash && (
                <Button variant="outline" onClick={() => void removePin()}>
                  Remove PIN
                </Button>
              )}
              {profile?.pinHash && <Badge variant="success">🔒 PIN active</Badge>}
            </div>
            {pinMsg && <p className="text-xs text-muted-foreground">{pinMsg}</p>}
          </div>

          <Separator />

          {/* Data rights */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border p-4">
              <div className="text-sm font-medium">Sign out everywhere</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Ends every session. Next open requires sign-in + PIN.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => {
                  void signOutAll().then(() => router.push("/login"));
                }}
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out all devices
              </Button>
            </div>
            <div className="rounded-md border p-4">
              <div className="text-sm font-medium">Export all data</div>
              <p className="mt-1 text-xs text-muted-foreground">
                JSON export of every document (with images), bundle and profile.
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void exportData()} disabled={busy === "export"}>
                {busy === "export" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Download export
              </Button>
            </div>
            <div className="rounded-md border border-destructive/40 p-4">
              <div className="text-sm font-medium text-destructive">Hard delete account</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Permanently destroys all records. Cannot be undone.
              </p>
              <Button variant="destructive" size="sm" className="mt-3" onClick={() => void hardDelete()} disabled={busy === "delete"}>
                <Trash2 className="h-3.5 w-3.5" /> Delete everything
              </Button>
            </div>
          </div>

          <div className="rounded-md bg-secondary/60 p-3 text-xs text-muted-foreground">
            🔒 Your records are yours: stored with owner-only access rules, never sold, deletable at
            any time. Vault mode: <span className="font-medium capitalize">{mode}</span> ·{" "}
            {stats.totalDocs} documents · {formatBytes(stats.storageBytes)} secured.
          </div>
        </CardContent>
      </Card>

      {/* Vault mode — explicit exit from demo into the live Supabase vault */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Cloud className="h-4 w-4 text-primary" />
            Vault Mode
          </CardTitle>
          <CardDescription>
            Live mode stores documents in your own Supabase project (Postgres + private Storage).
            Demo mode is device-local and never leaves this browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3">
            <div className="flex items-center gap-3">
              {mode === "supabase" ? (
                <Badge variant="success">● Live · Supabase</Badge>
              ) : (
                <Badge variant="warning">● Local Demo Vault</Badge>
              )}
              <div className="text-xs text-muted-foreground">
                {mode === "supabase"
                  ? "Signed in live — documents sync to Supabase Storage & Postgres."
                  : supabaseOn
                    ? "Demo/local mode is active on this device."
                    : "Supabase is not configured on this build — add keys to .env.local to go live."}
              </div>
            </div>
            {mode !== "supabase" && supabaseOn && (
              <Button onClick={() => void exitDemoToLive()} disabled={busy === "mode"}>
                {busy === "mode" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cloud className="h-4 w-4" />}
                Exit demo — switch to live Supabase
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Switching modes never deletes data: the demo vault stays on this device, and your live
            vault stays in Supabase.
          </p>
        </CardContent>
      </Card>

      {/* Preferences — discreet dark mode lives HERE only */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Moon className="h-4 w-4 text-primary" />
            Preferences · Appearance
          </CardTitle>
          <CardDescription>Light is the default. Dark mode is available for night reading.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-md border px-4 py-3">
            <div className="flex items-center gap-3">
              {mounted && theme === "dark" ? (
                <Moon className="h-4 w-4 text-primary" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
              <div>
                <div className="text-sm font-medium">Dark mode</div>
                <div className="text-xs text-muted-foreground">
                  {mounted ? (theme === "dark" ? "On — night reading theme" : "Off — light theme") : "Loading…"}
                </div>
              </div>
            </div>
            {mounted && (
              <Switch
                checked={theme === "dark"}
                onCheckedChange={(v) => setTheme(v ? "dark" : "light")}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Demo controls — only ever available in local demo mode */}
      {mode === "local" && (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4 text-primary" />
            Demo Controls
          </CardTitle>
          <CardDescription>
            Stage-demo recovery: reload the 25 realistic Nigerian student records at any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {busy === "demo" ? (
            <div className="space-y-2 rounded-md border bg-secondary/50 p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Rebuilding demo vault…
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
                {seedProgress.done} / {seedProgress.total} documents regenerated
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => void resetDemo()}>
              <RefreshCw className="h-4 w-4" />
              Load / Reset 25 realistic student records
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            Replaces everything in the vault with the demo cohort: result slips, fee receipts,
            admission letters and clearance forms across General–500L.
          </p>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
