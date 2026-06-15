import type { NextRequest } from "next/server";
import type { ReactNode } from "react";

export type TenantContext = {
  clubId?: string;
  slug: string;
};

const LOCALHOST_SUFFIX = ".localhost";
const CLUB_PATH_SEGMENT = "c";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function normalizeSlug(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const slug = value.trim().toLowerCase();
  return SLUG_PATTERN.test(slug) ? slug : null;
}

function getHostname(request: NextRequest): string {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  return host.split(":")[0]?.toLowerCase() ?? "";
}

function getSubdomainSlug(request: NextRequest): string | null {
  const hostname = getHostname(request);

  if (!hostname.endsWith(LOCALHOST_SUFFIX)) {
    return null;
  }

  const subdomain = hostname.slice(0, -LOCALHOST_SUFFIX.length);
  if (!subdomain || subdomain.includes(".")) {
    return null;
  }

  return normalizeSlug(subdomain);
}

function getPathSlug(request: NextRequest): string | null {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  const clubSegmentIndex = segments.indexOf(CLUB_PATH_SEGMENT);

  if (clubSegmentIndex === -1) {
    return null;
  }

  return normalizeSlug(segments[clubSegmentIndex + 1]);
}

export function getClubSlug(request: NextRequest): string | null {
  return getSubdomainSlug(request) ?? getPathSlug(request);
}

export function getTenantContext(slug: string): TenantContext {
  const normalizedSlug = normalizeSlug(slug);

  if (!normalizedSlug) {
    throw new Error("Invalid tenant slug");
  }

  return {
    clubId: normalizedSlug,
    slug: normalizedSlug,
  };
}

export function requireTenant(request: NextRequest): { slug: string } {
  const slug = getClubSlug(request);

  if (!slug) {
    throw new Error("Tenant context is required");
  }

  return { slug };
}

export function createTenantHeaders(slug: string): Headers {
  const tenant = getTenantContext(slug);
  const headers = new Headers();

  headers.set("x-club-slug", tenant.slug);
  headers.set("x-club-id", tenant.clubId ?? tenant.slug);

  return headers;
}

export function ClubProvider({ children }: { children: ReactNode }) {
  return children;
}
