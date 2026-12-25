import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { clientEnv } from "@/lib/env/clientEnv";
import { buildCsp } from "@/lib/security/securityHeaders";
import { isE2E } from "@/supabase/e2e";

// It exists for the two jobs that cannot live anywhere else: refreshing the
// Supabase session cookie on navigation (a Server Component cannot write
// cookies) and emitting a per-request CSP nonce. Route guards and redirects
// stay in page.tsx; write authorization stays in the database.
export async function proxy(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";
  const nonce = crypto.randomUUID();
  const csp = buildCsp({ isDev, nonce, supabaseUrl: clientEnv.NEXT_PUBLIC_SUPABASE_URL });

  // The nonce must be on the *request* CSP header: that is where Next reads it
  // from to stamp its own script tags, so the strict production policy actually
  // admits the RSC bootstrap instead of blocking hydration.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const createResponse = () => {
    const next = NextResponse.next({ request: { headers: requestHeaders } });
    next.headers.set("Content-Security-Policy", csp);
    return next;
  };
  let response = createResponse();

  // E2E runs against a mocked Supabase; server components own auth there.
  if (isE2E) {
    return response;
  }

  const supabase = createServerClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Without this the rotated refresh token is lost and idle sessions get dropped mid-navigation.
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          requestHeaders.set("cookie", request.cookies.toString());
          response = createResponse();
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  try {
    await supabase.auth.getClaims();
  } catch {
    // A transient auth-service failure must not 500 every page: page-level guards
    // still enforce access, the session just isn't refreshed on this pass.
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.[^/]+$).*)"],
};
