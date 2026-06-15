
import { createClient } from "@/lib/supabase/server";

export async function getMembershipStats(clubId: string) {
  const supabase = await createClient();
  await supabase.rpc('get_club_id'); // fallback
  const { data: total } = await supabase.from("members").select("id", { count: "exact" }).eq("club_id", clubId).is("deleted_at", null);
  const { data: newThisMonth } = await supabase.from("members").select("id", { count: "exact" }).eq("club_id", clubId).gte("created_at", new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()).is("deleted_at", null);
  const { data: byStatus } = await supabase.from("members").select("status").eq("club_id", clubId).is("deleted_at", null);
  const statusCounts: Record<string, number> = {};
  byStatus?.forEach(m => { statusCounts[m.status] = (statusCounts[m.status] || 0) + 1; });
  return { total: total?.length || 0, newThisMonth: newThisMonth?.length || 0, byStatus: statusCounts };
}

export async function getFinancialStats(clubId: string) {
  const supabase = await createClient();
  const { data: invoices } = await supabase.from("invoices").select("amount, status").eq("club_id", clubId);
  let collected = 0, outstanding = 0, overdue = 0;
  invoices?.forEach(inv => {
    if (inv.status === "paid") collected += inv.amount;
    else if (inv.status === "sent") outstanding += inv.amount;
    else if (inv.status === "overdue") overdue += inv.amount;
  });
  return { collected, outstanding, overdue, total: collected + outstanding + overdue };
}

export async function getAttendanceStats(clubId: string) {
  const supabase = await createClient();
  const { count: totalSessions } = await supabase.from("attendance_sessions").select("id", { count: "exact" }).eq("club_id", clubId);
  const { data: records } = await supabase.from("attendance_records").select("status, attendance_sessions!inner(club_id)").eq("attendance_sessions.club_id", clubId);
  const present = records?.filter(r => r.status === "present").length || 0;
  const total = records?.length || 0;
  return { totalSessions: totalSessions || 0, totalRecords: total, present, absent: total - present, rate: total ? Math.round((present/total)*100) : 0 };
}

export async function getEventStats(clubId: string) {
  const supabase = await createClient();
  const { count: total } = await supabase.from("events").select("id", { count: "exact" }).eq("club_id", clubId);
  const { count: upcoming } = await supabase.from("events").select("id", { count: "exact" }).eq("club_id", clubId).gte("start_date", new Date().toISOString());
  return { totalEvents: total || 0, upcoming: upcoming || 0 };
}

export async function getGrowthTrends(clubId: string) {
  const supabase = await createClient();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString();
    months.push({ month: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`, start, end });
  }
  const trends = [];
  for (const m of months) {
    const { count } = await supabase.from("members").select("id", { count: "exact" }).eq("club_id", clubId).lt("created_at", m.end).is("deleted_at", null);
    trends.push({ month: m.month, count: count || 0 });
  }
  return trends;
}
