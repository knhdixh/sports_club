export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}
export type JsonArray = JsonValue[];

export const clubRoles = [
  "owner",
  "admin",
  "treasurer",
  "coach",
  "instructor",
  "member",
  "parent",
  "auditor",
] as const;
export type ClubRole = (typeof clubRoles)[number];

export const clubLanguages = ["en", "fi"] as const;
export type ClubLanguage = (typeof clubLanguages)[number];

export const memberStatuses = ["active", "inactive", "suspended", "pending"] as const;
export type MemberStatus = (typeof memberStatuses)[number];

export const invoiceStatuses = ["draft", "sent", "paid", "overdue", "cancelled"] as const;
export type InvoiceStatus = (typeof invoiceStatuses)[number];

export const registrationStatuses = ["registered", "cancelled", "waitlisted", "attended", "no_show"] as const;
export type RegistrationStatus = (typeof registrationStatuses)[number];

export const attendanceMethods = ["qr", "manual", "nfc"] as const;
export type AttendanceMethod = (typeof attendanceMethods)[number];

export const recurrencePatterns = ["none", "daily", "weekly", "biweekly", "monthly"] as const;
export type RecurrencePattern = (typeof recurrencePatterns)[number];

export const teamGroupTypes = ["team", "group", "section"] as const;
export type TeamGroupType = (typeof teamGroupTypes)[number];

export const auditActions = ["insert", "update", "delete"] as const;
export type AuditAction = (typeof auditActions)[number];

export const eventVisibilities = ["public", "club-only", "team-only"] as const;
export type EventVisibility = (typeof eventVisibilities)[number];

export const attendanceSessionStatuses = ["scheduled", "in_progress", "completed", "cancelled"] as const;
export type AttendanceSessionStatus = (typeof attendanceSessionStatuses)[number];

export const attendanceRecordStatuses = ["present", "absent", "late", "excused"] as const;
export type AttendanceRecordStatus = (typeof attendanceRecordStatuses)[number];

export interface RecurrenceRule {
  pattern: RecurrencePattern;
  interval?: number;
  until?: string;
  daysOfWeek?: string[];
}

export interface ApiMeta {
  [key: string]: string | number | boolean | null | undefined;
}

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface PaginatedMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export interface ApiErrorDetails {
  [key: string]: string | number | boolean | null | undefined;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetails;
  };
}

export interface ClubDTO {
  id: string;
  name: string;
  subdomain: string;
  address: string | null;
  settings: JsonObject;
  createdAt: string;
  updatedAt: string;
}

export interface UserDTO {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  metadata: JsonObject;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMembershipDTO {
  id: string;
  userId: string;
  clubId: string;
  role: ClubRole;
  teamId: string | null;
  createdAt: string;
}

export interface MemberDTO {
  id: string;
  clubId: string;
  userId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  birthDate: string | null;
  status: MemberStatus;
  customFields: JsonObject;
  consentGiven: boolean;
  consentDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface TeamGroupDTO {
  id: string;
  clubId: string;
  name: string;
  type: TeamGroupType;
  parentId: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseDTO {
  id: string;
  clubId: string;
  name: string;
  description: string | null;
  capacity: number | null;
  fee: number;
  currency: string;
  schedule: JsonValue | null;
  instructorId: string | null;
  customQuestions: JsonArray;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventDTO {
  id: string;
  clubId: string;
  courseId: string | null;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  recurrence: RecurrenceRule | null;
  visibility: EventVisibility;
  capacity: number | null;
  fee: number;
  currency: string;
  location: string | null;
  requiredRoles: ClubRole[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationDTO {
  id: string;
  eventId: string;
  memberId: string;
  status: RegistrationStatus;
  registeredAt: string;
}

export interface WaitlistEntryDTO {
  id: string;
  eventId: string;
  memberId: string;
  position: number;
  joinedAt: string;
}

export interface InvoiceItemDTO {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceDTO {
  id: string;
  clubId: string;
  memberId: string;
  referenceNumber: string | null;
  amount: number;
  currency: string;
  status: InvoiceStatus;
  dueDate: string | null;
  issuedDate: string;
  description: string | null;
  stripePaymentIntentId: string | null;
  reminderCount?: number;
  lastReminderAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDTO {
  id: string;
  invoiceId: string;
  amount: number;
  method: string;
  stripeEventId: string | null;
  paidAt: string;
  createdAt: string;
}

export interface AttendanceSessionDTO {
  id: string;
  eventId: string | null;
  clubId: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  coachId: string | null;
  status: AttendanceSessionStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecordDTO {
  id: string;
  sessionId: string;
  memberId: string;
  status: AttendanceRecordStatus;
  checkedInAt: string | null;
  checkInMethod: AttendanceMethod | null;
}

export interface AnnouncementDTO {
  id: string;
  clubId: string;
  authorId: string;
  title: string;
  body: string | null;
  targetAudience: JsonObject;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentDTO {
  id: string;
  entityType: string;
  entityId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferencesDTO {
  id: string;
  userId: string;
  clubId: string;
  emailAnnouncements: boolean;
  emailReminders: boolean;
  emailInvoices: boolean;
  emailMarketing: boolean;
  unsubscribeToken: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDTO {
  id: string;
  clubId: string;
  actorId: string | null;
  action: AuditAction;
  entityType: string | null;
  entityId: string | null;
  changes: JsonValue | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface QrTokenDTO {
  id: string;
  memberId: string;
  tokenHash: string;
  issuedAt: string;
  expiresAt: string | null;
  usedAt: string | null;
}

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateClubInput {
  name: string;
  subdomain: string;
  address?: string;
  registrationNumber?: string;
}

export interface UpdateClubInput {
  name?: string;
  subdomain?: string;
  address?: string | null;
  registrationNumber?: string;
  settings?: JsonObject;
  logoUrl?: string | null;
  defaultLanguage?: ClubLanguage;
  timezone?: string;
}

export interface CreateMemberInput {
  clubId: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  status?: MemberStatus;
  customFields?: JsonObject;
  consentGiven?: boolean;
  consentDate?: string;
  notes?: string;
}

export interface UpdateMemberInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  status?: MemberStatus;
  customFields?: JsonObject;
  notes?: string;
}

export interface RegisterForEventInput {
  eventId: string;
  memberId: string;
  customAnswers?: JsonObject;
}

export interface CreateInvoiceInput {
  memberId: string;
  dueDate?: string;
  currency?: string;
  items: InvoiceItemInput[];
  description?: string;
  referenceNumber?: string;
}

export interface UpdateInvoiceInput {
  status?: InvoiceStatus;
  dueDate?: string;
  description?: string;
}



export interface CreateCourseInput {
  name: string;
  description?: string;
  capacity?: number;
  fee?: number;
  schedule?: JsonValue;
  instructorId?: string;
  customQuestions?: JsonArray;
}

export interface UpdateCourseInput {
  name?: string;
  description?: string;
  capacity?: number;
  fee?: number;
  schedule?: JsonValue;
  instructorId?: string;
  customQuestions?: JsonArray;
  isActive?: boolean;
}

export interface CreateEventInput {
  courseId?: string;
  name: string;
  startDate: string;
  endDate?: string;
  recurrence?: RecurrenceRule;
  visibility?: EventVisibility;
  capacity?: number;
  fee?: number;
  location?: string;
  description?: string;
  currency?: string;
  requiredRoles?: ClubRole[];
}

export interface UpdateEventInput {
  courseId?: string | null;
  name?: string;
  startDate?: string;
  endDate?: string | null;
  recurrence?: RecurrenceRule | null;
  visibility?: EventVisibility;
  capacity?: number | null;
  fee?: number;
  location?: string | null;
  description?: string | null;
  currency?: string;
  requiredRoles?: ClubRole[] | null;
}

export interface CreateAnnouncementInput {
  title: string;
  body?: string;
  targetAudience?: JsonObject;
}

export interface AddCommentInput {
  entityType: string;
  entityId: string;
  body: string;
  parentId?: string;
}
