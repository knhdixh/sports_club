"use server";

// Analytics export aggregates data from multiple feature modules — these cross-domain imports are intentional and part of the analytics module's design.
import { createClient } from "@/lib/supabase/server";
import { listMembers } from "@/features/members/service";
import { listInvoices } from "@/features/billing/invoices";
import Papa from "papaparse";

export async function exportMembersCSV(clubId: string): Promise<string> {
  const response = await listMembers(clubId, { pageSize: 10000 });
  const members = response.data.map((m) => ({
    ID: m.id,
    "First Name": m.firstName,
    "Last Name": m.lastName,
    Email: m.email,
    Phone: m.phone || "",
    Status: m.status,
    "Joined At": m.createdAt,
  }));

  return Papa.unparse(members);
}

export async function exportInvoicesCSV(clubId: string): Promise<string> {
  const invoices = await listInvoices(clubId);
  
  // We need member names, let's fetch them
  const supabase = await createClient();
  const memberIds = [...new Set(invoices.map((i) => i.memberId))];
  
  let membersMap: Record<string, string> = {};
  if (memberIds.length > 0) {
    const { data: members } = await supabase
      .from("members")
      .select("id, first_name, last_name")
      .in("id", memberIds);
      
    if (members) {
      membersMap = members.reduce((acc, m) => {
        acc[m.id] = `${m.first_name} ${m.last_name}`;
        return acc;
      }, {} as Record<string, string>);
    }
  }

  const invoiceData = invoices.map((i) => ({
    ID: i.id,
    "Reference Number": i.referenceNumber || "",
    Member: membersMap[i.memberId] || i.memberId,
    Amount: (i.amount / 100).toFixed(2),
    Currency: i.currency.toUpperCase(),
    Status: i.status,
    "Issue Date": i.issuedDate,
    "Due Date": i.dueDate || "",
  }));

  return Papa.unparse(invoiceData);
}

export async function exportAttendanceCSV(clubId: string): Promise<string> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("attendance_records")
    .select(`
      id,
      status,
      check_in_time,
      attendance_sessions!inner(
        id,
        club_id,
        date,
        name
      ),
      members (
        id,
        first_name,
        last_name
      )
    `)
    .eq("attendance_sessions.club_id", clubId);

  if (error) {
    throw new Error("Failed to fetch attendance records");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const records = (data || []).map((r: any) => ({
    "Session Date": r.attendance_sessions?.date || "",
    "Session Name": r.attendance_sessions?.name || "",
    "Member Name": r.members ? `${r.members.first_name} ${r.members.last_name}` : "",
    Status: r.status,
    "Check-in Time": r.check_in_time || "",
  }));

  return Papa.unparse(records);
}
