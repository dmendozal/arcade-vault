import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";
import type { Database } from "./database.types";

// Routes that require a session. This is an optimistic check only (claims, no
// database): the page itself still verifies the user.
const PROTECTED_PATHS = ["/account"];

// Refreshes the Supabase Auth session on every request that reaches proxy.ts.
// Server Components can't write cookies, so the refreshed token is stored on
// both the request (for Server Components) and the response (for the browser).
export async function updateSession(request: NextRequest) {
  const { url, publishableKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not run code between createServerClient and getClaims: getClaims
  // validates the token and triggers the refresh that calls setAll.
  const { data } = await supabase.auth.getClaims();

  // Signed-in users have nothing to do on /login: redirect before rendering
  // (no flash of the form). Carry over any refreshed auth cookies.
  const { pathname } = request.nextUrl;
  const redirectTo =
    data?.claims && pathname === "/login"
      ? "/"
      : !data?.claims && PROTECTED_PATHS.includes(pathname)
        ? "/login"
        : null;
  if (redirectTo) {
    const redirect = NextResponse.redirect(new URL(redirectTo, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
