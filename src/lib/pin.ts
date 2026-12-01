import { LOCAL_USER_KEY, PIN_SALT } from "@/lib/constants";

/** SHA-256 hash of the PIN + app salt. Never store raw PINs. */
export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${PIN_SALT}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export interface LocalSession {
  userId: string;
  email: string;
  fullName: string;
  loggedInAt: string;
}

export function getLocalSession(): LocalSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_USER_KEY);
    return raw ? (JSON.parse(raw) as LocalSession) : null;
  } catch {
    return null;
  }
}

export function setLocalSession(session: LocalSession): void {
  window.localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(session));
}

export function clearLocalSession(): void {
  window.localStorage.removeItem(LOCAL_USER_KEY);
}

/** PIN unlock state persists per tab session so demo navigation is friction-free. */
const PIN_UNLOCK_KEY = "docvault.pin.unlocked";

export function isPinUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(PIN_UNLOCK_KEY) === "1";
}

export function markPinUnlocked(): void {
  window.sessionStorage.setItem(PIN_UNLOCK_KEY, "1");
}

export function clearPinUnlocked(): void {
  window.sessionStorage.removeItem(PIN_UNLOCK_KEY);
}
