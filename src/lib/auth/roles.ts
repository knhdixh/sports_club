export enum ClubRole {
  Owner = "owner",
  Admin = "admin",
  Treasurer = "treasurer",
  Coach = "coach",
  Instructor = "instructor",
  Member = "member",
  Parent = "parent",
  Auditor = "auditor",
}

export type ClubMembership = {
  clubId: string;
  role: ClubRole;
};

export type RoleGuardUser = {
  role?: ClubRole | null;
  clubId?: string | null;
  clubs?: ClubMembership[] | null;
};

export class AuthError extends Error {
  statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

export type ClubPermission =
  | "manageClub"
  | "manageMembers"
  | "manageRoles"
  | "manageBilling"
  | "manageEvents"
  | "manageAttendance"
  | "manageAnnouncements"
  | "viewAnalytics"
  | "exportData"
  | "viewMembers"
  | "viewEvents"
  | "viewOwnData"
  | "viewOwnInvoices"
  | "viewOwnAttendance"
  | "viewAnnouncements"
  | "registerForEvents"
  | "viewLinkedChildrenData"
  | "registerChildrenForEvents"
  | "viewAllData"
  | "noPII";

export const ROLE_HIERARCHY = [
  ClubRole.Owner,
  ClubRole.Admin,
  ClubRole.Treasurer,
  ClubRole.Coach,
  ClubRole.Instructor,
  ClubRole.Member,
  ClubRole.Parent,
  ClubRole.Auditor,
] as const;

export const ROLE_WEIGHT: Record<ClubRole, number> = {
  [ClubRole.Owner]: 80,
  [ClubRole.Admin]: 70,
  [ClubRole.Treasurer]: 60,
  [ClubRole.Coach]: 50,
  [ClubRole.Instructor]: 40,
  [ClubRole.Member]: 30,
  [ClubRole.Parent]: 20,
  [ClubRole.Auditor]: 10,
};

export const ROLE_PERMISSION_MATRIX: Record<ClubRole, readonly ClubPermission[]> = {
  [ClubRole.Owner]: [
    "manageClub",
    "manageMembers",
    "manageRoles",
    "manageBilling",
    "manageEvents",
    "manageAttendance",
    "manageAnnouncements",
    "viewAnalytics",
    "exportData",
    "viewMembers",
    "viewEvents",
    "viewOwnData",
    "viewOwnInvoices",
    "viewOwnAttendance",
    "viewAnnouncements",
    "registerForEvents",
    "viewLinkedChildrenData",
    "registerChildrenForEvents",
    "viewAllData",
    "noPII",
  ],
  [ClubRole.Admin]: [
    "manageMembers",
    "manageRoles",
    "manageEvents",
    "manageAttendance",
    "manageAnnouncements",
    "viewAnalytics",
    "exportData",
    "viewMembers",
    "viewEvents",
    "viewOwnData",
    "viewOwnInvoices",
    "viewOwnAttendance",
    "viewAnnouncements",
    "registerForEvents",
  ],
  [ClubRole.Treasurer]: [
    "manageBilling",
    "viewMembers",
    "viewEvents",
    "viewAnalytics",
    "exportData",
  ],
  [ClubRole.Coach]: [
    "manageAttendance",
    "manageEvents",
    "manageAnnouncements",
    "viewMembers",
    "viewEvents",
    "viewAnnouncements",
  ],
  [ClubRole.Instructor]: [
    "manageAttendance",
    "viewMembers",
    "viewEvents",
    "registerForEvents",
  ],
  [ClubRole.Member]: [
    "viewOwnData",
    "viewOwnInvoices",
    "viewOwnAttendance",
    "viewAnnouncements",
    "registerForEvents",
  ],
  [ClubRole.Parent]: [
    "viewOwnData",
    "viewOwnInvoices",
    "viewOwnAttendance",
    "viewAnnouncements",
    "registerForEvents",
    "viewLinkedChildrenData",
    "registerChildrenForEvents",
  ],
  [ClubRole.Auditor]: [
    "viewAnalytics",
    "viewMembers",
    "viewEvents",
    "viewAllData",
    "noPII",
  ],
};

const rolePermissionSets = ROLE_HIERARCHY.reduce(
  (acc, role) => {
    acc[role] = new Set(ROLE_PERMISSION_MATRIX[role]);
    return acc;
  },
  {} as Record<ClubRole, ReadonlySet<ClubPermission>>,
);

export function hasRole(
  user: RoleGuardUser | null | undefined,
  ...roles: ClubRole[]
): boolean {
  if (!user || roles.length === 0) {
    return false;
  }

  if (user.role && roles.includes(user.role)) {
    return true;
  }

  return user.clubs?.some((club) => roles.includes(club.role)) ?? false;
}

export const hasAnyRole = hasRole;

export function requireRole(
  user: RoleGuardUser | null | undefined,
  ...roles: ClubRole[]
): void {
  if (!user) {
    throw new AuthError("Unauthorized", 401);
  }

  if (!hasRole(user, ...roles)) {
    throw new AuthError("Forbidden", 403);
  }
}

export function canAccessClub(
  user: RoleGuardUser | null | undefined,
  clubId: string,
): boolean {
  if (!user) {
    return false;
  }

  if (user.clubId === clubId) {
    return true;
  }

  return user.clubs?.some((club) => club.clubId === clubId) ?? false;
}

export function requireClubAccess(
  user: RoleGuardUser | null | undefined,
  clubId: string,
): void {
  if (!user) {
    throw new AuthError("Unauthorized", 401);
  }

  if (!canAccessClub(user, clubId)) {
    throw new AuthError("Forbidden", 403);
  }
}

export function requireClubRole(
  user: RoleGuardUser | null | undefined,
  clubId: string,
  ...roles: ClubRole[]
): void {
  requireClubAccess(user, clubId);

  const clubRole = getHighestRole(user, clubId);
  const allowed = roles.some((role) => getRoleWeight(clubRole) >= getRoleWeight(role));
  if (!allowed) {
    throw new AuthError("Forbidden", 403);
  }
}

export function getHighestRole(
  user: RoleGuardUser | null | undefined,
  clubId?: string,
): ClubRole {
  const roles = clubId
    ? [
        ...(user?.clubs?.filter((club) => club.clubId === clubId).map((club) => club.role) ?? []),
        ...(user?.clubId === clubId && user?.role ? [user.role] : []),
      ]
    : [
        ...(user?.role ? [user.role] : []),
        ...(user?.clubs?.map((club) => club.role) ?? []),
      ];

  return roles.reduce<ClubRole>((highest, role) => {
    return ROLE_WEIGHT[role] > ROLE_WEIGHT[highest] ? role : highest;
  }, ClubRole.Member);
}

export function getRoleWeight(role: ClubRole): number {
  return ROLE_WEIGHT[role];
}

export function isAboveOrEqual(
  user: RoleGuardUser | null | undefined,
  targetRole: ClubRole,
): boolean {
  if (!user) {
    return false;
  }

  return getRoleWeight(getHighestRole(user)) >= getRoleWeight(targetRole);
}

function hasPermission(user: RoleGuardUser | null | undefined, permission: ClubPermission): boolean {
  if (!user) {
    return false;
  }

  return [getHighestRole(user), ...(user.clubs?.map((club) => club.role) ?? [])].some((role) =>
    rolePermissionSets[role].has(permission),
  );
}

export function canManageClub(user: RoleGuardUser | null | undefined): boolean {
  return hasRole(user, ClubRole.Owner);
}

export function canManageRoles(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageRoles");
}

export function canManageBilling(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageBilling");
}

export function canManageEvents(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageEvents");
}

export function canManageMembers(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageMembers");
}

export function canManageAttendance(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageAttendance");
}

export function canViewAnalytics(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "viewAnalytics");
}

export function canExportData(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "exportData");
}

export function canSendAnnouncements(user: RoleGuardUser | null | undefined): boolean {
  return hasPermission(user, "manageAnnouncements");
}

export function canManageTeam(user: RoleGuardUser | null | undefined): boolean {
  return hasRole(user, ClubRole.Owner, ClubRole.Admin, ClubRole.Coach, ClubRole.Instructor);
}
