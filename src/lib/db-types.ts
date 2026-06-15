export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ClubRole =
  | "owner"
  | "admin"
  | "treasurer"
  | "coach"
  | "instructor"
  | "member"
  | "parent"
  | "auditor";

export type MemberStatus = "active" | "inactive" | "suspended" | "pending";
export type TeamGroupType = "team" | "group" | "section";
export type RegistrationStatus = "registered" | "cancelled" | "waitlisted" | "attended" | "no_show";
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";

export interface Club {
  id: string;
  subdomain: string;
  name: string;
  address: string | null;
  settings: Json;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
}

export interface ClubMembership {
  id: string;
  user_id: string;
  club_id: string;
  role: ClubRole;
  team_id: string | null;
  created_at: string;
}

export interface Member {
  id: string;
  club_id: string;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  status: MemberStatus;
  custom_fields: Json;
  consent_given: boolean;
  consent_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TeamGroup {
  id: string;
  club_id: string;
  name: string;
  type: TeamGroupType;
  parent_id: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  fee: number;
  currency: string;
  schedule: Json | null;
  instructor_id: string | null;
  custom_questions: Json;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  club_id: string;
  course_id: string | null;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  recurrence: Json | null;
  visibility: "public" | "club-only" | "team-only";
  capacity: number | null;
  fee: number;
  currency: string;
  location: string | null;
  required_roles: Json | null;
  created_at: string;
  updated_at: string;
}

export interface Registration {
  id: string;
  event_id: string;
  member_id: string;
  status: RegistrationStatus;
  registered_at: string;
}

export interface WaitlistEntry {
  id: string;
  event_id: string;
  member_id: string;
  position: number;
  joined_at: string;
}

export interface Invoice {
  id: string;
  club_id: string;
  member_id: string;
  reference_number: string | null;
  amount: number;
  currency: string;
  status: InvoiceStatus;
  due_date: string | null;
  issued_date: string;
  description: string | null;
  stripe_payment_intent_id: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeeAssignment {
  id: string;
  club_id: string;
  member_id: string;
  invoice_id: string;
  amount: number;
  currency: string;
  fee_type: "membership" | "course" | "event" | "other";
  description: string | null;
  due_date: string | null;
  recurring: boolean;
  recurrence_pattern: string | null;
  next_generation_date: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Payment {
  id: string;
  invoice_id: string;
  amount: number;
  method: string;
  stripe_event_id: string | null;
  paid_at: string;
  created_at: string;
}

export interface AttendanceSession {
  id: string;
  event_id: string | null;
  club_id: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  coach_id: string | null;
  status: "scheduled" | "in_progress" | "completed" | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  session_id: string;
  member_id: string;
  status: "present" | "absent" | "late" | "excused";
  checked_in_at: string | null;
  check_in_method: "qr" | "manual" | "nfc" | null;
}

export interface Announcement {
  id: string;
  club_id: string;
  author_id: string;
  title: string;
  body: string | null;
  target_audience: Json;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  entity_type: string;
  entity_id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreference {
  id: string;
  user_id: string;
  club_id: string;
  email_announcements: boolean;
  email_reminders: boolean;
  email_invoices: boolean;
  email_marketing: boolean;
  unsubscribe_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  club_id: string;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  changes: Json | null;
  ip_address: string | null;
  created_at: string;
}

export interface QrToken {
  id: string;
  member_id: string;
  token_hash: string;
  issued_at: string;
  expires_at: string | null;
  used_at: string | null;
}

export interface Database {
  public: {
    Tables: {
      clubs: { Row: Club };
      users: { Row: User };
      club_memberships: { Row: ClubMembership };
      members: { Row: Member };
      teams_groups: { Row: TeamGroup };
      courses: { Row: Course };
      events: { Row: Event };
      registrations: { Row: Registration };
      waitlist: { Row: WaitlistEntry };
      invoices: { Row: Invoice };
      fee_assignments: { Row: FeeAssignment };
      invoice_items: { Row: InvoiceItem };
      payments: { Row: Payment };
      attendance_sessions: { Row: AttendanceSession };
      attendance_records: { Row: AttendanceRecord };
      announcements: { Row: Announcement };
      comments: { Row: Comment };
      notification_preferences: { Row: NotificationPreference };
      audit_logs: { Row: AuditLog };
      qr_tokens: { Row: QrToken };
    };
    Enums: {
      club_role: ClubRole;
      member_status: MemberStatus;
      team_group_type: TeamGroupType;
      registration_status: RegistrationStatus;
      invoice_status: InvoiceStatus;
    };
  };
}
