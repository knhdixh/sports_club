"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { format, isWithinInterval, parseISO } from "date-fns";
import { Calendar as CalendarIcon, CheckCircle2, XCircle, Clock, Activity } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { getMyAttendance } from "./actions";

type AttendanceRecord = {
  status: string;
  check_in_time: string | null;
  attendance_sessions: {
    id: string;
    club_id: string;
    date: string;
    name: string;
  };
};

type AttendanceStats = {
  records: AttendanceRecord[];
  present: number;
  absent: number;
  late: number;
  total: number;
  percentage: number;
};

export default function AttendancePage() {
  const { data: session } = useSession();
  const params = useParams();
  const clubSlug = typeof params?.clubSlug === "string" ? params.clubSlug : "";
  
  const [stats, setStats] = React.useState<AttendanceStats | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dateRange, setDateRange] = React.useState("all");
  const [viewMode, setViewMode] = React.useState<"list" | "calendar">("list");

  React.useEffect(() => {
    async function loadData() {
      if (!session?.user?.id || !clubSlug) return;
      
      setIsLoading(true);
      try {
        // In a real app, we'd resolve clubSlug to clubId first.
        // For now, assuming clubSlug is the clubId or we can use it directly.
        // Let's just pass clubSlug as clubId for this example.
        const data = await getMyAttendance(clubSlug, session.user.id);
        setStats(data as unknown as AttendanceStats);
      } catch (error) {
        console.error("Failed to load attendance", error);
      } finally {
        setIsLoading(false);
      }
    }
    
    loadData();
  }, [session?.user?.id, clubSlug]);

  const filteredRecords = React.useMemo(() => {
    if (!stats?.records) return [];
    
    const now = new Date();
    return stats.records.filter(record => {
      if (dateRange === "all") return true;
      
      const recordDate = parseISO(record.attendance_sessions.date);
      if (dateRange === "month") {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return isWithinInterval(recordDate, { start, end });
      }
      if (dateRange === "year") {
        const start = new Date(now.getFullYear(), 0, 1);
        const end = new Date(now.getFullYear(), 11, 31);
        return isWithinInterval(recordDate, { start, end });
      }
      return true;
    }).sort((a, b) => new Date(b.attendance_sessions.date).getTime() - new Date(a.attendance_sessions.date).getTime());
  }, [stats?.records, dateRange]);

  const calendarEvents = React.useMemo(() => {
    return filteredRecords.map(record => ({
      date: record.attendance_sessions.date,
      label: record.status
    }));
  }, [filteredRecords]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "present":
        return <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20 border-green-500/20"><CheckCircle2 className="w-3 h-3 mr-1" /> Present</Badge>;
      case "absent":
        return <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20"><XCircle className="w-3 h-3 mr-1" /> Absent</Badge>;
      case "late":
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20 border-yellow-500/20"><Clock className="w-3 h-3 mr-1" /> Late</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Attendance History</h2>
        <p className="text-muted-foreground">
          Track your participation and attendance records.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? "-" : `${Math.round(stats?.percentage || 0)}%`}</div>
            <p className="text-xs text-muted-foreground">Overall attendance</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Present</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? "-" : stats?.present || 0}</div>
            <p className="text-xs text-muted-foreground">Sessions attended</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Late</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? "-" : stats?.late || 0}</div>
            <p className="text-xs text-muted-foreground">Sessions late</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absent</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? "-" : stats?.absent || 0}</div>
            <p className="text-xs text-muted-foreground">Sessions missed</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <CardTitle>Session History</CardTitle>
            <CardDescription>Your recent attendance records</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Select range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="year">This Year</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center border rounded-md">
              <Button 
                variant={viewMode === "list" ? "secondary" : "ghost"} 
                size="sm" 
                className="rounded-none rounded-l-md px-3"
                onClick={() => setViewMode("list")}
              >
                List
              </Button>
              <Button 
                variant={viewMode === "calendar" ? "secondary" : "ghost"} 
                size="sm" 
                className="rounded-none rounded-r-md px-3"
                onClick={() => setViewMode("calendar")}
              >
                Calendar
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-12 bg-muted rounded animate-pulse" />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <CalendarIcon className="mx-auto h-10 w-10 mb-4 opacity-20" />
              <p>No attendance records found for this period.</p>
            </div>
          ) : viewMode === "list" ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Check-in Time</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">
                        {format(parseISO(record.attendance_sessions.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>{record.attendance_sessions.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.check_in_time ? format(parseISO(record.check_in_time), "h:mm a") : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        {getStatusBadge(record.status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="flex justify-center p-4 border rounded-md bg-card">
              <Calendar 
                view="month" 
                events={calendarEvents}
                className="w-full max-w-md"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
