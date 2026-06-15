import { z } from "zod";

import {
  attendanceMethods,
  clubRoles,
  clubLanguages,
  eventVisibilities,
  invoiceStatuses,
  memberStatuses,
  recurrencePatterns,
  teamGroupTypes,
  type AddCommentInput,
  type CreateAnnouncementInput,
  type CreateClubInput,
  type CreateCourseInput,
  type CreateEventInput,
  type CreateInvoiceInput,
  type CreateMemberInput,
  type InvoiceItemInput,
  type RegisterForEventInput,
  type UpdateClubInput,
  type UpdateCourseInput,
  type UpdateEventInput,
  type UpdateMemberInput,
  type JsonObject,
  type JsonValue,
  type RecurrenceRule,
} from "./types";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(z.string(), jsonValueSchema)]),
);

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), jsonValueSchema);

const dateStringSchema = z.string().trim().min(1, "Date is required");
const textSchema = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

export const invoiceItemSchema: z.ZodType<InvoiceItemInput> = z.object({
  description: textSchema(1, 255),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().nonnegative(),
});

export const createClubSchema: z.ZodType<CreateClubInput> = z.object({
  name: textSchema(1, 200),
  subdomain: z
    .string()
    .trim()
    .min(1)
    .max(63)
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Subdomain must be lowercase and URL-safe"),
  address: optionalText(500),
  registrationNumber: optionalText(100),
});

export const updateClubSchema: z.ZodType<UpdateClubInput> = z.object({
  name: optionalText(200),
  subdomain: z
    .string()
    .trim()
    .min(1)
    .max(63)
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Subdomain must be lowercase and URL-safe")
    .optional(),
  address: z.string().trim().min(1).max(500).nullable().optional(),
  registrationNumber: optionalText(100),
  settings: jsonObjectSchema.optional(),
  logoUrl: z.string().trim().url().nullable().optional(),
  defaultLanguage: z.enum(clubLanguages).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
});

export const createMemberSchema: z.ZodType<CreateMemberInput> = z.object({
  clubId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  firstName: optionalText(100),
  lastName: optionalText(100),
  email: z.string().trim().email().optional(),
  phone: optionalText(50),
  birthDate: z.string().trim().min(1).optional(),
  status: z.enum(memberStatuses).optional(),
  customFields: jsonObjectSchema.optional(),
  consentGiven: z.boolean().optional(),
  consentDate: z.string().trim().min(1).optional(),
  notes: optionalText(5000),
});

export const updateMemberSchema: z.ZodType<UpdateMemberInput> = z.object({
  firstName: optionalText(100),
  lastName: optionalText(100),
  email: z.string().trim().email().optional(),
  phone: optionalText(50),
  birthDate: z.string().trim().min(1).optional(),
  status: z.enum(memberStatuses).optional(),
  customFields: jsonObjectSchema.optional(),
  notes: optionalText(5000),
});

export const registerForEventSchema: z.ZodType<RegisterForEventInput> = z.object({
  eventId: z.string().uuid(),
  memberId: z.string().uuid(),
  customAnswers: jsonObjectSchema.optional(),
});

export const createInvoiceSchema: z.ZodType<CreateInvoiceInput> = z.object({
  memberId: z.string().uuid(),
  dueDate: z.string().trim().min(1).optional(),
  currency: z.string().trim().length(3).toLowerCase().optional(),
  items: z.array(invoiceItemSchema).min(1),
  description: optionalText(1000),
  referenceNumber: optionalText(100),
});

export const createCourseSchema: z.ZodType<CreateCourseInput> = z.object({
  name: textSchema(1, 200),
  description: optionalText(2000),
  capacity: z.number().int().nonnegative().optional(),
  fee: z.number().int().nonnegative().optional(),
  schedule: jsonValueSchema.optional(),
  instructorId: z.string().uuid().optional(),
  customQuestions: z.array(jsonValueSchema).optional(),
});

export const updateCourseSchema: z.ZodType<UpdateCourseInput> = z.object({
  name: optionalText(200),
  description: optionalText(2000),
  capacity: z.number().int().nonnegative().optional(),
  fee: z.number().int().nonnegative().optional(),
  schedule: jsonValueSchema.optional(),
  instructorId: z.string().uuid().optional(),
  customQuestions: z.array(jsonValueSchema).optional(),
  isActive: z.boolean().optional(),
});

const recurrenceRuleSchema: z.ZodType<RecurrenceRule> = z.object({
  pattern: z.enum(recurrencePatterns),
  interval: z.number().int().positive().optional(),
  until: z.string().trim().min(1).optional(),
  daysOfWeek: z.array(z.string().trim().min(1)).optional(),
});

export const createEventSchema: z.ZodType<CreateEventInput> = z.object({
  courseId: z.string().uuid().optional(),
  name: textSchema(1, 200),
  startDate: dateStringSchema,
  endDate: z.string().trim().min(1).optional(),
  recurrence: recurrenceRuleSchema.optional(),
  visibility: z.enum(eventVisibilities).optional(),
  capacity: z.number().int().nonnegative().optional(),
  fee: z.number().int().nonnegative().optional(),
  location: optionalText(500),
  description: optionalText(2000),
  currency: z.string().trim().length(3).toLowerCase().optional(),
  requiredRoles: z.array(z.enum(clubRoles)).optional(),
});

export const updateEventSchema: z.ZodType<UpdateEventInput> = z.object({
  courseId: z.string().uuid().nullable().optional(),
  name: optionalText(200),
  startDate: z.string().trim().min(1).optional(),
  endDate: z.string().trim().min(1).nullable().optional(),
  recurrence: recurrenceRuleSchema.nullable().optional(),
  visibility: z.enum(eventVisibilities).optional(),
  capacity: z.number().int().nonnegative().nullable().optional(),
  fee: z.number().int().nonnegative().optional(),
  location: optionalText(500).nullable().optional(),
  description: optionalText(2000).nullable().optional(),
  currency: z.string().trim().length(3).toLowerCase().optional(),
  requiredRoles: z.array(z.enum(clubRoles)).nullable().optional(),
});

export const createAnnouncementSchema: z.ZodType<CreateAnnouncementInput> = z.object({
  title: textSchema(1, 200),
  body: optionalText(5000),
  targetAudience: jsonObjectSchema.optional(),
});

export const addCommentSchema: z.ZodType<AddCommentInput> = z.object({
  entityType: textSchema(1, 100),
  entityId: z.string().uuid(),
  body: textSchema(1, 5000),
  parentId: z.string().uuid().optional(),
});

export {
  attendanceMethods,
  clubRoles,
  eventVisibilities,
  invoiceStatuses,
  memberStatuses,
  recurrencePatterns,
  teamGroupTypes,
};
