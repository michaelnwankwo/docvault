import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { sanitizeNextPath } from "@/lib/auth-redirect";

/**
 * Magic-link landing route (PKCE flow, forced by @supabase/ssr).
 *
 * Why this exists instead of landing straight on /dashboard:
 *   1. The PKCE `?code=` exchange runs SERVER-SIDE before any app JS loads,
 *      so VaultGuard can never race the session exchange and bounce a
 *      freshly-signed-in user back to /login.
 *   2. The intended destination (`?next=`) is preserved safely — same-origin
 *      relative paths only (see sanitizeNextPath).
 *   3. Legacy implicit-hash links (`#access_token=…`) still work: when no
 *      `code` is present we redirect to `next` and the browser carries the
 *      fragment across the 303, where the client detector picks it up.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = sanitizeNextPath(searchParams.get("next"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (code && supabaseUrl && supabaseAnonKey) {
    try {
      const cookieStore = await cookies();
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (items: { name: string; value: string; options?: CookieOptions }[]) => {
            for (const { name, value, options } of items) {
              cookieStore.set(name, value, options);
            }
          },
        },
      });
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(next, origin), 303);
      }
    } catch {
      /* fall through to the error redirect */
    }
    // A code was present but could not be exchanged (used/expired link, or
    // opened on a different browser than the one that requested it).
    return NextResponse.redirect(new URL("/login?error=auth", origin), 303);
  }

  // No code: implicit-hash legacy links land here with #access_token — send the
  // user to `next`; the browser preserves the fragment across the redirect.
  return NextResponse.redirect(new URL(next, origin), 303);
}
