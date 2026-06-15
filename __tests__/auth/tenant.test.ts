import { describe, expect, test } from "vitest";
import { NextRequest } from "next/server";
import { getClubSlug, createTenantHeaders } from "@/lib/tenant";

describe("Tenant Detection", () => {
  describe("getClubSlug", () => {
    test("extracts slug from /c/demo-fc/dashboard", () => {
      const req = new NextRequest("http://localhost:3000/c/demo-fc/dashboard");
      expect(getClubSlug(req)).toBe("demo-fc");
    });

    test("extracts slug from nested paths /c/tennis-club/events/123", () => {
      const req = new NextRequest("http://localhost:3000/c/tennis-club/events/123");
      expect(getClubSlug(req)).toBe("tennis-club");
    });

    test("returns null for non-club path", () => {
      const req = new NextRequest("http://localhost:3000/about");
      expect(getClubSlug(req)).toBeNull();
    });

    test("returns null for empty /c/", () => {
      const req = new NextRequest("http://localhost:3000/c/");
      expect(getClubSlug(req)).toBeNull();
    });

    test("extracts slug from subdomain", () => {
      const req = new NextRequest("http://demo-fc.localhost:3000/");
      expect(getClubSlug(req)).toBe("demo-fc");
    });
  });

  describe("createTenantHeaders", () => {
    test("returns x-club-slug and x-club-id headers", () => {
      const headers = createTenantHeaders("demo-fc");
      expect(headers.get("x-club-slug")).toBe("demo-fc");
      expect(headers.get("x-club-id")).toBe("demo-fc");
    });

    test("throws error for invalid slug", () => {
      expect(() => createTenantHeaders("")).toThrow("Invalid tenant slug");
    });
  });
});
