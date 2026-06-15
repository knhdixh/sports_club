"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { MoreHorizontal, Search, Loader2 } from "lucide-react";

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
import { MemberDTO, MemberStatus } from "@/lib/types";
import { getMembersAction } from "./actions";
import Link from "next/link";

const statusColors: Record<MemberStatus, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  inactive: "secondary",
  suspended: "destructive",
  pending: "outline",
};

export default function MembersPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [clubSlug, setClubSlug] = React.useState<string>("");

  React.useEffect(() => {
    params.then((p) => setClubSlug(p.clubSlug));
  }, [params]);

  const [data, setData] = React.useState<MemberDTO[]>([]);
  const [total, setTotal] = React.useState(0);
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
      newParams.set("page", "1"); // Reset to page 1 on search
      router.push(`${pathname}?${newParams.toString()}`);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput, pathname, router, searchParams]);

  const fetchMembers = React.useCallback(async () => {
    if (!clubSlug) return;
    setLoading(true);
    try {
      const result = await getMembersAction(clubSlug, {
        page,
        pageSize,
        search: search || undefined,
        status: status !== "all" ? (status as MemberStatus) : undefined,
        teamId: teamId !== "all" ? teamId : undefined,
      });
      setData(result.data);
      setTotal(result.meta.total);
    } catch (error) {
      console.error("Failed to fetch members:", error);
    } finally {
      setLoading(false);
    }
  }, [clubSlug, page, pageSize, search, status, teamId]);

  React.useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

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

  const columns: ColumnDef<MemberDTO>[] = [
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
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => {
        const member = row.original;
        const name = `${member.firstName || ""} ${member.lastName || ""}`.trim() || "Unknown";
        return (
          <Link
            href={`/${clubSlug}/members/${member.id}`}
            className="font-medium hover:underline"
          >
            {name}
          </Link>
        );
      },
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => <div>{row.getValue("email") || "-"}</div>,
    },
    {
      accessorKey: "team",
      header: "Team",
      cell: () => {
        // We don't have team info directly on MemberDTO, it's in club_memberships
        // For now, we'll just show a placeholder or leave it empty
        return <div>-</div>;
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.getValue("status") as MemberStatus;
        return (
          <Badge
            variant={statusColors[status]}
            className={
              status === "active"
                ? "bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-300"
                : status === "pending"
                ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-300"
                : ""
            }
          >
            {status}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const member = row.original;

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
                onClick={() => navigator.clipboard.writeText(member.id)}
              >
                Copy member ID
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={`/${clubSlug}/members/${member.id}`}>View details</Link>
              </DropdownMenuItem>
              <DropdownMenuItem>Edit member</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const table = useReactTable({
    data,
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
        <h1 className="text-2xl font-bold tracking-tight">Members</h1>
        <Button>Add Member</Button>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 items-center space-x-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search members..."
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
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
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
          <Select>
            <SelectTrigger className="w-[150px] h-8">
              <SelectValue placeholder="Move to team" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="team1">Team A</SelectItem>
              <SelectItem value="team2">Team B</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="secondary" size="sm">
            Send reminder
          </Button>
          <Button variant="outline" size="sm" className="ml-auto">
            Export CSV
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
        ) : data.length ? (
          data.map((member) => (
            <Card key={member.id}>
              <CardContent className="p-4 flex flex-col gap-2">
                <div className="flex justify-between items-start">
                  <div>
                    <Link href={`/${clubSlug}/members/${member.id}`} className="font-medium hover:underline">
                      {`${member.firstName || ""} ${member.lastName || ""}`.trim() || "Unknown"}
                    </Link>
                    <div className="text-sm text-muted-foreground">{member.email || "-"}</div>
                  </div>
                  <Badge variant={statusColors[member.status]}>{member.status}</Badge>
                </div>
              </CardContent>
            </Card>
          ))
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
