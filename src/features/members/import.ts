import Papa from "papaparse";

import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";
import type { JsonObject } from "@/lib/types";
import { validateCustomFieldSchema, getClubFields } from "./custom-fields";
import { MemberServiceError } from "./service";

export type MemberImportError = {
  row: number;
  field: string;
  message: string;
};

export type MemberImportResult = {
  created: number;
  skipped: number;
  errors: MemberImportError[];
};

export type MemberImportColumnMapping = Record<string, string>;

type ImportRow = Record<string, string | undefined>;

type MemberImportRow = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  customFields: JsonObject;
  row: number;
};

const MAX_ROWS = 1000;
const BATCH_SIZE = 50;

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new MemberServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function requireClubAccess(clubId: string): Promise<void> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new MemberServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to validate club access");

  if (!data) {
    throw new MemberServiceError("Club not found", "NOT_FOUND", 404);
  }
}

function normalizeHeader(value: string): string {
  return value.trim();
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function isPresent(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getMappedValue(row: ImportRow, sourceColumn: string): string | undefined {
  const value = row[sourceColumn];
  if (typeof value !== "string") return undefined;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function pushError(errors: MemberImportError[], row: number, field: string, message: string): void {
  errors.push({ row, field, message });
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export async function importMembersFromCSV(
  clubId: string,
  csvText: string,
  columnMapping: MemberImportColumnMapping,
): Promise<MemberImportResult> {
  await requireClubAccess(clubId);

  const parsed = Papa.parse<ImportRow>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
  });

  if (parsed.errors.length > 0) {
    throw new MemberServiceError(parsed.errors[0]?.message ?? "Invalid CSV file", "INVALID_CSV", 400);
  }

  const rows = parsed.data.filter((row) => Object.values(row).some((value) => typeof value === "string" && value.trim().length > 0));
  if (rows.length > MAX_ROWS) {
    throw new MemberServiceError(`CSV import is limited to ${MAX_ROWS} rows`, "ROW_LIMIT_EXCEEDED", 400);
  }

  const supabase = await createClient();
  const [fieldsResult, membersResult] = await Promise.all([
    getClubFields(clubId),
    supabase.from("members").select("email").eq("club_id", clubId).is("deleted_at", null),
  ]);

  const fields = fieldsResult;
  const { data: existingMembers, error: membersError } = membersResult;
  assertNoDatabaseError(membersError, "Unable to load existing member emails");

  const knownEmails = new Set(
    (existingMembers ?? [])
      .map((member) => (typeof member.email === "string" ? normalizeEmail(member.email) : null))
      .filter((email): email is string => Boolean(email)),
  );

  const customFieldsByName = new Map(fields.map((field) => [field.fieldName, field]));
  const customFieldsById = new Map(fields.map((field) => [field.id, field]));
  const importRows: MemberImportRow[] = [];
  const errors: MemberImportError[] = [];
  const seenEmails = new Set<string>();

  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = index + 1;
    const row = rows[index] ?? {};
    const mapped: Partial<MemberImportRow> & { customFields: JsonObject } = { customFields: {} };
    const customFieldValues = mapped.customFields;

    for (const [sourceColumn, targetField] of Object.entries(columnMapping)) {
      const value = getMappedValue(row, sourceColumn);
      if (!value) continue;

      switch (targetField) {
        case "firstName":
          mapped.firstName = value;
          break;
        case "lastName":
          mapped.lastName = value;
          break;
        case "email":
          mapped.email = value;
          break;
        case "phone":
          mapped.phone = value;
          break;
        case "birthDate":
          mapped.birthDate = value;
          break;
        case "teamName":
          break;
        default: {
          const customField = customFieldsByName.get(targetField) ?? customFieldsById.get(targetField);
          if (!customField) {
            pushError(errors, rowNumber, sourceColumn, `Unknown mapped field '${targetField}'`);
            break;
          }

          customFieldValues[customField.fieldName] =
            customField.fieldType === "number"
              ? Number(value)
              : customField.fieldType === "boolean"
                ? value.toLowerCase() === "true"
                  ? true
                  : value.toLowerCase() === "false"
                    ? false
                    : value
                : value;
          break;
        }
      }
    }

    if (!isPresent(mapped.firstName)) pushError(errors, rowNumber, "firstName", "First name is required");
    if (!isPresent(mapped.lastName)) pushError(errors, rowNumber, "lastName", "Last name is required");
    if (!isPresent(mapped.email)) {
      pushError(errors, rowNumber, "email", "Email is required");
    } else if (!/^\S+@\S+\.\S+$/.test(mapped.email)) {
      pushError(errors, rowNumber, "email", "Email is invalid");
    }

    for (const field of fields) {
      const value = customFieldValues[field.fieldName] ?? customFieldValues[field.id];
      if (field.required && (value === undefined || value === null || value === "")) {
        pushError(errors, rowNumber, field.fieldName, `${field.fieldName} is required`);
        continue;
      }

      if (value !== undefined && value !== null && value !== "" && !validateCustomFieldSchema(field.fieldType, value, field.options)) {
        pushError(errors, rowNumber, field.fieldName, `${field.fieldName} has an invalid ${field.fieldType} value`);
      }
    }

    if (mapped.email) {
      const normalizedEmail = normalizeEmail(mapped.email);
      if (knownEmails.has(normalizedEmail) || seenEmails.has(normalizedEmail)) {
        pushError(errors, rowNumber, "email", "A member with this email already exists in this club");
      }
      seenEmails.add(normalizedEmail);
    }

    if (!mapped.firstName || !mapped.lastName || !mapped.email) {
      continue;
    }

    if (errors.some((error) => error.row === rowNumber)) {
      continue;
    }

    importRows.push({
      firstName: mapped.firstName,
      lastName: mapped.lastName,
      email: mapped.email,
      phone: mapped.phone,
      birthDate: mapped.birthDate,
      customFields: customFieldValues,
      row: rowNumber,
    });
  }

  let created = 0;
  for (const batch of chunk(importRows, BATCH_SIZE)) {
    const { error, data } = await supabase
      .from("members")
      .insert(
        batch.map((member) => ({
          club_id: clubId,
          first_name: member.firstName,
          last_name: member.lastName,
          email: member.email,
          phone: member.phone ?? null,
          birth_date: member.birthDate ?? null,
          status: "pending",
          custom_fields: member.customFields,
          consent_given: false,
          consent_date: null,
          notes: null,
        })),
      )
      .select("id");

    assertNoDatabaseError(error, "Unable to import members");
    created += data?.length ?? batch.length;
  }

  return {
    created,
    skipped: rows.length - created,
    errors,
  };
}
