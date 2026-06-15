import { NextResponse } from "next/server";

import { importMembersFromCSV } from "@/features/members/import";
import type { MemberImportColumnMapping } from "@/features/members/import";
import { MemberServiceError } from "@/features/members/service";
import type { ApiError } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string }>;
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof MemberServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Member import API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    const formData = await request.formData();
    const file = formData.get("file") ?? formData.get("csv");

    if (!(file instanceof File)) {
      return jsonError("VALIDATION_ERROR", "CSV file is required", 400);
    }

    const mappingRaw = formData.get("columnMapping");
    let columnMapping: MemberImportColumnMapping = {};
    if (mappingRaw) {
      try {
        columnMapping = JSON.parse(String(mappingRaw)) as MemberImportColumnMapping;
      } catch {
        return jsonError("VALIDATION_ERROR", "columnMapping must be valid JSON", 400);
      }
    }
    const csvText = await file.text();
    const result = await importMembersFromCSV(clubId, csvText, columnMapping);

    return NextResponse.json({ data: result }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
