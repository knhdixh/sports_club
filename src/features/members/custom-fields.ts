import { z } from "zod";

import { auth } from "@/lib/auth/config";
import { ClubRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const customFieldTypes = ["text", "number", "date", "select", "boolean"] as const;
export type CustomFieldType = (typeof customFieldTypes)[number];

export type CustomFieldDTO = {
  id: string;
  clubId: string;
  fieldName: string;
  fieldType: CustomFieldType;
  required: boolean;
  options: string[];
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
};

type CustomFieldRow = {
  id: string;
  club_id: string;
  field_name: string;
  field_type: CustomFieldType;
  required: boolean | null;
  options: unknown;
  display_order: number | null;
  created_at: string;
  updated_at: string;
};

type MembershipRow = {
  role: ClubRole;
};

type AddCustomFieldInput = {
  fieldName: string;
  fieldType: CustomFieldType;
  required?: boolean;
  options?: string[];
  displayOrder?: number;
};

type ReorderFieldInput = {
  id: string;
  displayOrder: number;
};

export class CustomFieldServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "CustomFieldServiceError";
  }
}

const addCustomFieldSchema = z.object({
  fieldName: z.string().trim().min(1, "Field name is required").max(100),
  fieldType: z.enum(customFieldTypes),
  required: z.boolean().optional(),
  options: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  displayOrder: z.number().int().min(0).optional(),
});

const reorderFieldsSchema = z.array(
  z.object({
    id: z.string().uuid(),
    displayOrder: z.number().int().min(0),
  }),
);

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new CustomFieldServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new CustomFieldServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function getMembership(clubId: string): Promise<MembershipRow | null> {
  const userId = await getCurrentUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club membership");
  return data as MembershipRow | null;
}

async function requireClubAccess(clubId: string): Promise<void> {
  const membership = await getMembership(clubId);
  if (!membership) {
    throw new CustomFieldServiceError("Club not found", "NOT_FOUND", 404);
  }
}

async function requireAdmin(clubId: string): Promise<void> {
  const membership = await getMembership(clubId);
  if (!membership || ![ClubRole.Owner, ClubRole.Admin].includes(membership.role)) {
    throw new CustomFieldServiceError("Only club owners and admins can manage member fields", "FORBIDDEN", 403);
  }
}

function toStringOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((option): option is string => typeof option === "string");
}

function toCustomFieldDTO(row: CustomFieldRow): CustomFieldDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    fieldName: row.field_name,
    fieldType: row.field_type,
    required: row.required ?? false,
    options: toStringOptions(row.options),
    displayOrder: row.display_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?)?$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function validateCustomFieldSchema(fieldType: CustomFieldType, value: unknown, options: string[] = []): boolean {
  switch (fieldType) {
    case "text":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "date":
      return typeof value === "string" && isIsoDate(value);
    case "select":
      return typeof value === "string" && options.includes(value);
    case "boolean":
      return typeof value === "boolean";
    default:
      return false;
  }
}

export async function getClubFields(clubId: string): Promise<CustomFieldDTO[]> {
  await requireClubAccess(clubId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_member_fields")
    .select("id,club_id,field_name,field_type,required,options,display_order,created_at,updated_at")
    .eq("club_id", clubId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  assertNoDatabaseError(error, "Unable to load member fields");
  return ((data ?? []) as CustomFieldRow[]).map(toCustomFieldDTO);
}

export async function addCustomField(clubId: string, input: AddCustomFieldInput): Promise<CustomFieldDTO> {
  await requireAdmin(clubId);

  const parsed = addCustomFieldSchema.parse(input);
  const existingFields = await getClubFields(clubId);
  if (existingFields.length >= 20) {
    throw new CustomFieldServiceError("A club cannot have more than 20 custom member fields", "FIELD_LIMIT_REACHED", 400);
  }

  const options = parsed.fieldType === "select" ? [...new Set(parsed.options ?? [])] : [];
  if (parsed.fieldType === "select" && options.length === 0) {
    throw new CustomFieldServiceError("Select fields require at least one option", "INVALID_FIELD_OPTIONS", 400);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_member_fields")
    .insert({
      club_id: clubId,
      field_name: parsed.fieldName,
      field_type: parsed.fieldType,
      required: parsed.required ?? false,
      options,
      display_order: parsed.displayOrder ?? existingFields.length,
    })
    .select("id,club_id,field_name,field_type,required,options,display_order,created_at,updated_at")
    .single();

  assertNoDatabaseError(error, "Unable to add member field");
  return toCustomFieldDTO(data as CustomFieldRow);
}

export async function removeCustomField(clubId: string, fieldId: string): Promise<void> {
  await requireAdmin(clubId);

  const supabase = await createClient();
  const { data: field, error: fieldError } = await supabase
    .from("club_member_fields")
    .select("id,field_name")
    .eq("id", fieldId)
    .eq("club_id", clubId)
    .maybeSingle();

  assertNoDatabaseError(fieldError, "Unable to load member field");
  if (!field) {
    throw new CustomFieldServiceError("Member field not found", "NOT_FOUND", 404);
  }

  const { error: deleteError } = await supabase.from("club_member_fields").delete().eq("id", fieldId).eq("club_id", clubId);
  assertNoDatabaseError(deleteError, "Unable to remove member field");

  const { data: members, error: membersError } = await supabase
    .from("members")
    .select("id,custom_fields")
    .eq("club_id", clubId)
    .is("deleted_at", null);

  assertNoDatabaseError(membersError, "Unable to clean member field values");

  await Promise.all(
    (members ?? []).map(async (member) => {
      const customFields = member.custom_fields;
      if (!customFields || typeof customFields !== "object" || Array.isArray(customFields)) return;

      const nextFields = { ...(customFields as Record<string, unknown>) };
      delete nextFields[fieldId];
      delete nextFields[field.field_name as string];

      const { error } = await supabase
        .from("members")
        .update({ custom_fields: nextFields })
        .eq("id", member.id)
        .eq("club_id", clubId);

      assertNoDatabaseError(error, "Unable to clean member field values");
    }),
  );
}

export async function reorderFields(clubId: string, fields: ReorderFieldInput[]): Promise<CustomFieldDTO[]> {
  await requireAdmin(clubId);

  const parsed = reorderFieldsSchema.parse(fields);
  const supabase = await createClient();

  await Promise.all(
    parsed.map(async (field) => {
      const { error } = await supabase
        .from("club_member_fields")
        .update({ display_order: field.displayOrder })
        .eq("id", field.id)
        .eq("club_id", clubId);

      assertNoDatabaseError(error, "Unable to reorder member fields");
    }),
  );

  return getClubFields(clubId);
}

export async function validateCustomFieldValues(
  clubId: string,
  customFields: Record<string, unknown>,
): Promise<{ valid: boolean; errors?: string[] }> {
  await requireClubAccess(clubId);

  const fields = await getClubFields(clubId);
  const errors: string[] = [];
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  const fieldsByName = new Map(fields.map((field) => [field.fieldName, field]));

  for (const field of fields) {
    const value = customFields[field.id] ?? customFields[field.fieldName];
    if (field.required && !hasValue(value)) {
      errors.push(`${field.fieldName} is required`);
      continue;
    }

    if (hasValue(value) && !validateCustomFieldSchema(field.fieldType, value, field.options)) {
      errors.push(`${field.fieldName} has an invalid ${field.fieldType} value`);
    }
  }

  for (const fieldKey of Object.keys(customFields)) {
    if (!fieldsById.has(fieldKey) && !fieldsByName.has(fieldKey)) {
      errors.push(`${fieldKey} is not a configured member field`);
    }
  }

  return errors.length > 0 ? { valid: false, errors } : { valid: true };
}
