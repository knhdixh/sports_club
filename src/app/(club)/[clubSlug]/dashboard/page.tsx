"use client";

import { useEffect, useState, use } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";
import { Users, DollarSign, CalendarCheck, Calendar, Loader2 } from "lucide-react";

type DateRange = "30days" | "thisMonth" | "12months";

export default function DashboardPage({ params }: { params: Promise<{ clubSlug: string }> }) {
  const { clubSlug } = use(params);
  const [dateRange, setDateRange] = useState<DateRange>("30days");
  const [loading, setLoading] = useState(true);
  
  const [membership, setMembership] = useState<any>(null);
  const [financial, setFinancial] = useState<any>(null);
  const [attendance, setAttendance] = useState<any>(null);
  const [events, setEvents] = useState<any>(null);
  const [growth, setGrowth] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [memRes, finRes, attRes, evRes, groRes] = await Promise.all([
          fetch(`/api/clubs/${clubSlug}/analytics?type=membership`),
          fetch(`/api/clubs/${clubSlug}/analytics?type=financial`),
          fetch(`/api/clubs/${clubSlug}/analytics?type=attendance`),
          fetch(`/api/clubs/${clubSlug}/analytics?type=events`),
          fetch(`/api/clubs/${clubSlug}/analytics?type=growth`),
        ]);

        const [memData, finData, attData, evData, groData] = await Promise.all([
          memRes.json(),
          finRes.json(),
          attRes.json(),
          evRes.json(),
          groRes.json(),
        ]);

        setMembership(memData.data);
        setFinancial(finData.data);
        setAttendance(attData.data);
        setEvents(evData.data);
        setGrowth(groData.data);
      } catch (error) {
        console.error("Failed to fetch analytics", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [clubSlug, dateRange]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

  const attendancePieData = attendance ? [
    { name: 'Present', value: attendance.present },
    { name: 'Absent', value: attendance.absent },
  ] : [];

  const financialBarData = financial ? [
    { name: 'Collected', amount: financial.collected },
    { name: 'Outstanding', amount: financial.outstanding },
    { name: 'Overdue', amount: financial.overdue },
  ] : [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <div className="flex items-center gap-2">
          <Button 
            variant={dateRange === "30days" ? "default" : "outline"} 
            onClick={() => setDateRange("30days")}
            size="sm"
          >
            Last 30 days
          </Button>
          <Button 
            variant={dateRange === "thisMonth" ? "default" : "outline"} 
            onClick={() => setDateRange("thisMonth")}
            size="sm"
          >
            This Month
          </Button>
          <Button 
            variant={dateRange === "12months" ? "default" : "outline"} 
            onClick={() => setDateRange("12months")}
            size="sm"
          >
            Last 12 Months
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Members</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{membership?.total || 0}</div>
                <p className="text-xs text-muted-foreground">
                  +{membership?.newThisMonth || 0} this month
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Revenue MTD</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${financial?.collected?.toLocaleString() || 0}</div>
                <p className="text-xs text-muted-foreground">
                  ${financial?.outstanding?.toLocaleString() || 0} outstanding
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
                <CalendarCheck className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{attendance?.rate || 0}%</div>
                <p className="text-xs text-muted-foreground">
                  Across {attendance?.totalSessions || 0} sessions
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Upcoming Events</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{events?.upcoming || 0}</div>
                <p className="text-xs text-muted-foreground">
                  Out of {events?.totalEvents || 0} total events
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="col-span-1 lg:col-span-2">
              <CardHeader>
                <CardTitle>Member Growth</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={growth || []} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" stroke="#8884d8" strokeWidth={2} activeDot={{ r: 8 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue Overview</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financialBarData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#82ca9d" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Attendance Distribution</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendancePieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      fill="#8884d8"
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                    >
                      {attendancePieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
