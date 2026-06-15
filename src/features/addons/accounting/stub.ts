export interface AccountingExport {
  id: string;
  clubId: string;
  periodStart: string;
  periodEnd: string;
  status: "pending" | "completed" | "failed";
  url?: string;
}

export interface ChartOfAccounts {
  id: string;
  clubId: string;
  code: string;
  name: string;
  type: "asset" | "liability" | "equity" | "revenue" | "expense";
}

export async function exportToAccountingSystem(_clubId: string, _periodStart: string, _periodEnd: string) {
  return { status: 501, message: "Coming Soon" };
}

export async function syncChartOfAccounts(_clubId: string) {
  return { status: 501, message: "Coming Soon" };
}

export async function getAccountingStatus(_clubId: string) {
  return { status: 501, message: "Coming Soon" };
}
