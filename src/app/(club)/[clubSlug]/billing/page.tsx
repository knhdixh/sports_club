"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { MoreHorizontal, Search, Loader2, Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InvoiceDTO, InvoiceStatus, MemberDTO } from "@/lib/types";
import { getInvoicesAction, updateInvoiceAction, cancelInvoiceAction } from "./actions";
import { getMembersAction } from "../members/actions";
import { toast } from "sonner";

const statusColors: Record<InvoiceStatus, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary",
  sent: "default",
  paid: "default",
  overdue: "destructive",
  cancelled: "outline",
};

export default function BillingPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [clubSlug, setClubSlug] = React.useState<string>("");

  React.useEffect(() => {
    params.then((p) => setClubSlug(p.clubSlug));
  }, [params]);

  const [data, setData] = React.useState<InvoiceDTO[]>([]);
  const [members, setMembers] = React.useState<Record<string, MemberDTO>>({});
  const [loading, setLoading] = React.useState(true);

  const page = parseInt(searchParams?.get("page") || "1");
  const pageSize = parseInt(searchParams?.get("pageSize") || "10");
  const search = searchParams?.get("search") || "";
  const status = searchParams?.get("status") || "all";
  const teamId = searchParams?.get("teamId") || "all";

  const [searchInput, setSearchInput] = React.useState(search);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const newParams = new URLSearchParams(searchParams?.toString() || "");
      if (searchInput) {
        newParams.set("search", searchInput);
      } else {
        newParams.delete("search");
      }
      newParams.set("page", "1");
      router.push(`${pathname}?${newParams.toString()}`);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput, pathname, router, searchParams]);

  const fetchData = React.useCallback(async () => {
    if (!clubSlug) return;
    setLoading(true);
    try {
      const [invoicesResult, membersResult] = await Promise.all([
        getInvoicesAction(clubSlug),
        getMembersAction(clubSlug, { page: 1, pageSize: 1000 }), // Fetch all members for mapping
      ]);
      
      setData(invoicesResult.data);
      
      const membersMap: Record<string, MemberDTO> = {};
      membersResult.data.forEach((m) => {
        membersMap[m.id] = m;
      });
      setMembers(membersMap);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [clubSlug]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const updateFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams?.toString() || "");
    if (value && value !== "all") {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    newParams.set("page", "1");
    router.push(`${pathname}?${newParams.toString()}`);
  };

  const updatePagination = (newPage: number, newPageSize?: number) => {
    const newParams = new URLSearchParams(searchParams?.toString() || "");
    newParams.set("page", newPage.toString());
    if (newPageSize) {
      newParams.set("pageSize", newPageSize.toString());
    }
    router.push(`${pathname}?${newParams.toString()}`);
  };

  const [rowSelection, setRowSelection] = React.useState({});

  const handleBulkAction = async (action: "send" | "mark_sent" | "cancel") => {
    const selectedIds = Object.keys(rowSelection).map((index) => filteredData[parseInt(index)].id);
    if (selectedIds.length === 0) return;

    try {
      if (action === "mark_sent") {
        await Promise.all(selectedIds.map(id => updateInvoiceAction(clubSlug, id, { status: "sent" })));
        toast.success(`Marked ${selectedIds.length} invoices as sent`);
      } else if (action === "cancel") {
        await Promise.all(selectedIds.map(id => cancelInvoiceAction(clubSlug, id)));
        toast.success(`Cancelled ${selectedIds.length} invoices`);
      } else if (action === "send") {
        // In a real app, this would trigger an email sending service
        await Promise.all(selectedIds.map(id => updateInvoiceAction(clubSlug, id, { status: "sent" })));
        toast.success(`Sent ${selectedIds.length} invoices`);
      }
      setRowSelection({});
      fetchData();
    } catch {
      toast.error("Failed to perform bulk action");
    }
  };

  // Client-side filtering
  const filteredData = React.useMemo(() => {
    return data.filter((invoice) => {
      if (status !== "all" && invoice.status !== status) return false;
      
      if (search) {
        const member = members[invoice.memberId];
        const memberName = member ? `${member.firstName || ""} ${member.lastName || ""}`.toLowerCase() : "";
        const ref = (invoice.referenceNumber || "").toLowerCase();
        const searchLower = search.toLowerCase();
        if (!memberName.includes(searchLower) && !ref.includes(searchLower)) {
          return false;
        }
      }
      
      // Team filtering would go here if we had team data on invoices/members
      
      return true;
    });
  }, [data, status, search, members]);

  // Client-side pagination
  const paginatedData = React.useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, page, pageSize]);

  const total = filteredData.length;

  const columns: ColumnDef<InvoiceDTO>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "referenceNumber",
      header: "Invoice #",
      cell: ({ row }) => {
        const ref = row.getValue("referenceNumber") as string;
        return <span className="font-medium">{ref || "Draft"}</span>;
      },
    },
    {
      accessorKey: "memberId",
      header: "Member",
      cell: ({ row }) => {
        const memberId = row.getValue("memberId") as string;
        const member = members[memberId];
        const name = member ? `${member.firstName || ""} ${member.lastName || ""}`.trim() : "Unknown";
        return <div>{name}</div>;
      },
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => {
        const amount = row.getValue("amount") as number;
        const currency = row.original.currency;
        return <div>{new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100)}</div>;
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.getValue("status") as InvoiceStatus;
        return (
          <Badge
            variant={statusColors[status]}
            className={
              status === "paid"
                ? "bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-300"
                : status === "sent"
                ? "bg-blue-100 text-blue-800 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300"
                : status === "cancelled"
                ? "line-through opacity-50"
                : ""
            }
          >
            {status}
          </Badge>
        );
      },
    },
    {
      accessorKey: "dueDate",
      header: "Due Date",
      cell: ({ row }) => {
        const date = row.getValue("dueDate") as string;
        return <div>{date ? new Date(date).toLocaleDateString() : "-"}</div>;
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const invoice = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(invoice.id)}
              >
                Copy ID
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {invoice.status === "draft" && (
                <DropdownMenuItem onClick={() => {
                  updateInvoiceAction(clubSlug, invoice.id, { status: "sent" }).then(() => fetchData());
                }}>
                  Mark as Sent
                </DropdownMenuItem>
              )}
              {invoice.status === "sent" && (
                <DropdownMenuItem onClick={() => {
                  updateInvoiceAction(clubSlug, invoice.id, { status: "paid" }).then(() => fetchData());
                }}>
                  Mark as Paid
                </DropdownMenuItem>
              )}
              {invoice.status !== "cancelled" && (
                <DropdownMenuItem 
                  className="text-destructive"
                  onClick={() => {
                    cancelInvoiceAction(clubSlug, invoice.id).then(() => fetchData());
                  }}
                >
                  Cancel Invoice
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const table = useReactTable({
    data: paginatedData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    onRowSelectionChange: setRowSelection,
    state: {
      rowSelection,
    },
    manualPagination: true,
    pageCount: Math.ceil(total / pageSize),
  });

  const selectedCount = Object.keys(rowSelection).length;

  return (
    <div className="w-full space-y-4 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Billing & Invoices</h1>
        <Button render={<Link href={`/${clubSlug}/billing/new`} />}>
          <Plus className="mr-2 h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 items-center space-x-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search invoices..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select value={status} onValueChange={(val) => updateFilter("status", val)}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={teamId} onValueChange={(val) => updateFilter("teamId", val)}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Team" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Teams</SelectItem>
              {/* Teams would be fetched and mapped here */}
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedCount > 0 && (
        <div className="flex items-center gap-2 rounded-md border bg-muted/50 p-2">
          <span className="text-sm font-medium px-2">
            {selectedCount} selected
          </span>
          <Button variant="secondary" size="sm" onClick={() => handleBulkAction("send")}>
            Send Selected
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleBulkAction("mark_sent")}>
            Mark as Sent
          </Button>
          <Button variant="destructive" size="sm" className="ml-auto" onClick={() => handleBulkAction("cancel")}>
            Cancel Selected
          </Button>
        </div>
      )}

      <div className="rounded-md border hidden md:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid grid-cols-1 gap-4 md:hidden">
        {loading ? (
          <div className="flex justify-center p-4"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : paginatedData.length ? (
          paginatedData.map((invoice) => {
            const member = members[invoice.memberId];
            const name = member ? `${member.firstName || ""} ${member.lastName || ""}`.trim() : "Unknown";
            return (
              <Card key={invoice.id}>
                <CardContent className="p-4 flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-medium">{invoice.referenceNumber || "Draft"}</div>
                      <div className="text-sm text-muted-foreground">{name}</div>
                    </div>
                    <Badge variant={statusColors[invoice.status]}>{invoice.status}</Badge>
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <div className="font-semibold">
                      {new Intl.NumberFormat("en", { style: "currency", currency: invoice.currency.toUpperCase() }).format(invoice.amount / 100)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Due: {invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "-"}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <div className="text-center p-4 text-muted-foreground">No results.</div>
        )}
      </div>
      <div className="flex items-center justify-between space-x-2 py-4">
        <div className="flex items-center space-x-2">
          <p className="text-sm font-medium">Rows per page</p>
          <Select
            value={pageSize.toString()}
            onValueChange={(value) => {
              updatePagination(1, Number(value));
            }}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue placeholder={pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 25, 50].map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center space-x-2">
          <div className="flex w-[100px] items-center justify-center text-sm font-medium">
            Page {page} of {Math.max(1, Math.ceil(total / pageSize))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => updatePagination(page - 1)}
            disabled={page <= 1 || loading}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => updatePagination(page + 1)}
            disabled={page >= Math.ceil(total / pageSize) || loading}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
