import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/lib/auth/config";
import { ClubRole, canAccessClub, isAboveOrEqual, type RoleGuardUser } from "@/lib/auth/roles";
import { createTenantHeaders, getClubSlug } from "@/lib/tenant";
import { updateSession } from "@/lib/supabase/middleware";

type MiddlewareRequest = NextRequest & {
  auth?: {
    user: RoleGuardUser;
  } | null;
};



function isPathMatch(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

function isApiRoute(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

function isClubRoute(pathname: string): boolean {
  return isPathMatch(pathname, "/c");
}

function isAdminRoute(pathname: string): boolean {
  return isPathMatch(pathname, "/admin");
}

function isSettingsRoute(pathname: string): boolean {
  return isPathMatch(pathname, "/settings");
}

function isPublicPageRoute(pathname: string): boolean {
  return ["/", "/sign-in", "/sign-up", "/reset-password", "/onboarding"].some((path) =>
    isPathMatch(pathname, path),
  );
}

function isPublicApiRoute(pathname: string): boolean {
  return isPathMatch(pathname, "/api/auth") || isPathMatch(pathname, "/api/public") || pathname === "/api/webhooks/stripe";
}

function getApiClubId(pathname: string): string | null {
  const match = pathname.match(/^\/api\/clubs\/([^/]+)(?:\/|$)/);

  return match ? decodeURIComponent(match[1]) : null;
}

function copyRequestHeaderOverrides(source: NextResponse, target: NextResponse) {
  source.headers.forEach((value, key) => {
    if (key === "x-middleware-override-headers" || key.startsWith("x-middleware-request-")) {
      target.headers.set(key, value);
    }
  });
}

function copyResponseCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach(({ name, value, ...options }) => {
    target.cookies.set(name, value, options);
  });
}

function addTenantContext(request: MiddlewareRequest, response: NextResponse): NextResponse {
  if (!isClubRoute(request.nextUrl.pathname)) {
    return response;
  }

  const slug = getClubSlug(request);
  if (!slug) {
    return response;
  }

  const tenantHeaders = createTenantHeaders(slug);
  const requestHeaders = new Headers(request.headers);

  tenantHeaders.forEach((value, key) => {
    requestHeaders.set(key, value);
    response.headers.set(key, value);
  });

  const requestOverride = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  copyRequestHeaderOverrides(requestOverride, response);

  return response;
}

function getContentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "img-src 'self' data: blob:",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "connect-src 'self'",
  ].join("; ");
}

function applySecurityHeaders(response: NextResponse, request: MiddlewareRequest) {
  response.headers.set("Content-Security-Policy", getContentSecurityPolicy());

  if (!isApiRoute(request.nextUrl.pathname)) {
    return;
  }

  const origin = request.headers.get("origin");

  response.headers.set("Vary", "Origin");
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With, X-CSRF-Token",
  );
  response.headers.set("Access-Control-Allow-Origin", origin ?? "*");

  if (origin) {
    response.headers.set("Access-Control-Allow-Credentials", "true");
  }
}

function buildSignInRedirect(request: MiddlewareRequest): NextResponse {
  const redirectUrl = new URL("/sign-in", request.nextUrl.origin);
  redirectUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);

  return NextResponse.redirect(redirectUrl);
}

function buildHomeRedirect(request: MiddlewareRequest): NextResponse {
  return NextResponse.redirect(new URL("/", request.nextUrl.origin));
}

function buildApiError(request: MiddlewareRequest, status: 401 | 403, message: string): NextResponse {
  const response = NextResponse.json({ error: message }, { status });
  applySecurityHeaders(response, request);

  return response;
}

function requireAccess(request: MiddlewareRequest): NextResponse | null {
  const pathname = request.nextUrl.pathname;
  const session = request.auth;

  if (isPublicPageRoute(pathname) || isPublicApiRoute(pathname)) {
    return null;
  }

  if (isClubRoute(pathname)) {
    if (!session) {
      return isApiRoute(pathname) ? buildApiError(request, 401, "Unauthorized") : buildSignInRedirect(request);
    }

    return null;
  }

  if (isAdminRoute(pathname) || isSettingsRoute(pathname)) {
    if (!session) {
      return isApiRoute(pathname) ? buildApiError(request, 401, "Unauthorized") : buildSignInRedirect(request);
    }

    if (!isAboveOrEqual(session.user, ClubRole.Admin)) {
      return isApiRoute(pathname) ? buildApiError(request, 403, "Forbidden") : buildHomeRedirect(request);
    }

    return null;
  }

  if (isApiRoute(pathname)) {
    const clubId = getApiClubId(pathname);

    if (!clubId) {
      return null;
    }

    if (!session) {
      return buildApiError(request, 401, "Unauthorized");
    }

    if (!canAccessClub(session.user, clubId)) {
      return buildApiError(request, 403, "Forbidden");
    }
  }

  return null;
}

export default auth(async function middleware(request: MiddlewareRequest) {
  if (request.method === "OPTIONS" && isApiRoute(request.nextUrl.pathname)) {
    const response = new NextResponse(null, { status: 204 });
    applySecurityHeaders(response, request);
    return response;
  }

  const response = isApiRoute(request.nextUrl.pathname)
    ? NextResponse.next()
    : addTenantContext(request, NextResponse.next());
  const supabaseResponse = await updateSession(request);

  copyResponseCookies(supabaseResponse, response);

  supabaseResponse.headers.forEach((value, key) => {
    if (key !== "set-cookie") {
      response.headers.set(key, value);
    }
  });

  const accessResponse = requireAccess(request);

  if (accessResponse) {
    copyResponseCookies(response, accessResponse);
    applySecurityHeaders(accessResponse, request);
    return accessResponse;
  }

  applySecurityHeaders(response, request);
  return response;
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|_vercel|favicon.ico|.*\\..*).*)"],
};
