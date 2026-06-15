import { describe, expect, test } from "vitest";
import {
  ClubRole,
  hasRole,
  hasAnyRole,
  getRoleWeight,
  isAboveOrEqual,
  canManageClub,
  canManageMembers,
  canManageBilling,
  canManageEvents,
  canViewAnalytics,
  type RoleGuardUser,
} from "@/lib/auth/roles";

describe("Roles & Permissions", () => {
  describe("Role Hierarchy", () => {
    test("owner is above all roles", () => {
      const user: RoleGuardUser = { role: ClubRole.Owner };
      expect(isAboveOrEqual(user, ClubRole.Owner)).toBe(true);
      expect(isAboveOrEqual(user, ClubRole.Admin)).toBe(true);
      expect(isAboveOrEqual(user, ClubRole.Member)).toBe(true);
      expect(isAboveOrEqual(user, ClubRole.Auditor)).toBe(true);
    });

    test("admin is above member", () => {
      const user: RoleGuardUser = { role: ClubRole.Admin };
      expect(isAboveOrEqual(user, ClubRole.Member)).toBe(true);
    });

    test("member is NOT above admin", () => {
      const user: RoleGuardUser = { role: ClubRole.Member };
      expect(isAboveOrEqual(user, ClubRole.Admin)).toBe(false);
    });

    test("self-equality holds", () => {
      const user: RoleGuardUser = { role: ClubRole.Coach };
      expect(isAboveOrEqual(user, ClubRole.Coach)).toBe(true);
    });
  });

  describe("hasRole", () => {
    test("returns true when role matches", () => {
      const user: RoleGuardUser = { role: ClubRole.Admin };
      expect(hasRole(user, ClubRole.Admin)).toBe(true);
    });

    test("returns false when role does not match", () => {
      const user: RoleGuardUser = { role: ClubRole.Member };
      expect(hasRole(user, ClubRole.Admin)).toBe(false);
    });

    test("checks clubs array for role match", () => {
      const user: RoleGuardUser = { clubs: [{ clubId: "1", role: ClubRole.Treasurer }] };
      expect(hasRole(user, ClubRole.Treasurer)).toBe(true);
    });
  });

  describe("hasAnyRole", () => {
    test("returns true if at least one role matches", () => {
      const user: RoleGuardUser = { role: ClubRole.Coach };
      expect(hasAnyRole(user, ClubRole.Admin, ClubRole.Coach)).toBe(true);
    });

    test("returns false if no roles match", () => {
      const user: RoleGuardUser = { role: ClubRole.Member };
      expect(hasAnyRole(user, ClubRole.Owner, ClubRole.Admin)).toBe(false);
    });
  });

  describe("getRoleWeight", () => {
    test("owner has the highest weight", () => {
      expect(getRoleWeight(ClubRole.Owner)).toBeGreaterThan(getRoleWeight(ClubRole.Admin));
      expect(getRoleWeight(ClubRole.Owner)).toBe(80);
    });

    test("auditor has lower weight than admin", () => {
      expect(getRoleWeight(ClubRole.Auditor)).toBeLessThan(getRoleWeight(ClubRole.Admin));
    });
  });

  describe("Permission Guards", () => {
    test("canManageClub allows only owner", () => {
      expect(canManageClub({ role: ClubRole.Owner })).toBe(true);
      expect(canManageClub({ role: ClubRole.Admin })).toBe(false);
    });

    test("canManageMembers allows owner and admin", () => {
      expect(canManageMembers({ role: ClubRole.Owner })).toBe(true);
      expect(canManageMembers({ role: ClubRole.Admin })).toBe(true);
      expect(canManageMembers({ role: ClubRole.Member })).toBe(false);
    });

    test("canManageBilling allows owner and treasurer", () => {
      expect(canManageBilling({ role: ClubRole.Owner })).toBe(true);
      expect(canManageBilling({ role: ClubRole.Treasurer })).toBe(true);
      expect(canManageBilling({ role: ClubRole.Admin })).toBe(false);
    });

    test("canManageEvents allows owner, admin, coach", () => {
      expect(canManageEvents({ role: ClubRole.Owner })).toBe(true);
      expect(canManageEvents({ role: ClubRole.Admin })).toBe(true);
      expect(canManageEvents({ role: ClubRole.Coach })).toBe(true);
      expect(canManageEvents({ role: ClubRole.Member })).toBe(false);
    });

    test("canViewAnalytics allows owner, admin, treasurer, auditor", () => {
      expect(canViewAnalytics({ role: ClubRole.Owner })).toBe(true);
      expect(canViewAnalytics({ role: ClubRole.Admin })).toBe(true);
      expect(canViewAnalytics({ role: ClubRole.Treasurer })).toBe(true);
      expect(canViewAnalytics({ clubs: [{ clubId: "1", role: ClubRole.Auditor }] })).toBe(true);
      expect(canViewAnalytics({ role: ClubRole.Member })).toBe(false);
    });
  });
});
