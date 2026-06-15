"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { 
  Calendar, 
  CreditCard, 
  Megaphone, 
  Users, 
  Activity,
  ArrowRight,
  Clock
} from "lucide-react";

import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// Placeholder data types
type Team = { id: string; name: string; role: string };
type Event = { id: string; title: string; date: string; time: string; location: string };
type Announcement = { id: string; title: string; date: string; excerpt: string };

export default function MemberPortalDashboard() {
  const { data: session } = useSession();
  const params = useParams();
  const clubSlug = typeof params?.clubSlug === "string" ? params.clubSlug : "";

  // Placeholder state
  const [teams, setTeams] = React.useState<Team[]>([]);
  const [events, setEvents] = React.useState<Event[]>([]);
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [pendingInvoicesCount, setPendingInvoicesCount] = React.useState(0);
  const [attendancePercent, setAttendancePercent] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    // Simulate fetching data
    const loadData = async () => {
      setIsLoading(true);
      try {
        // In a real app, these would be server actions or API calls
        await new Promise(resolve => setTimeout(resolve, 500));
        
        setTeams([
          { id: "1", name: "Varsity Team", role: "Player" },
          { id: "2", name: "Weekend League", role: "Captain" },
        ]);
        
        setEvents([
          { id: "1", title: "Weekly Practice", date: "Today", time: "18:00", location: "Main Field" },
          { id: "2", title: "Championship Match", date: "Tomorrow", time: "14:00", location: "Away Stadium" },
          { id: "3", title: "Team Meeting", date: "Friday", time: "19:00", location: "Clubhouse" },
        ]);
        
        setAnnouncements([
          { id: "1", title: "New Training Schedule", date: "2 days ago", excerpt: "Please check the updated training schedule for next month." },
          { id: "2", title: "Annual General Meeting", date: "1 week ago", excerpt: "The AGM will be held on the 15th. All members are expected to attend." },
        ]);
        
        setPendingInvoicesCount(2);
        setAttendancePercent(85);
      } catch (error) {
        console.error("Failed to load dashboard data", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const userName = session?.user?.name || "Member";
  const userEmail = session?.user?.email || "";
  const memberId = session?.user?.id?.substring(0, 8).toUpperCase() || "M-12345";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Welcome back, {userName}. Here&apos;s what&apos;s happening in your club.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Welcome Card */}
        <Card className="col-span-full lg:col-span-2 bg-primary/5 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle>Member Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 border-2 border-primary/20">
                <AvatarImage src={session?.user?.image || undefined} />
                <AvatarFallback className="text-lg bg-primary/10 text-primary">
                  {userName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <h3 className="text-2xl font-semibold leading-none tracking-tight">{userName}</h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>ID: {memberId}</span>
                  <span>•</span>
                  <span>{userEmail}</span>
                </div>
                <div className="flex gap-2 mt-2">
                  <Badge variant="secondary">Active Member</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attendance Overview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Attendance This Month
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? "-" : `${attendancePercent}%`}</div>
            <p className="text-xs text-muted-foreground">
              +5% from last month
            </p>
            <div className="mt-4 h-2 w-full bg-secondary rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-500 ease-in-out" 
                style={{ width: `${attendancePercent}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Upcoming Events */}
        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Events</CardTitle>
              <CardDescription>Your next scheduled activities</CardDescription>
            </div>
            <Calendar className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center gap-4 animate-pulse">
                    <div className="h-10 w-10 bg-muted rounded-md" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-muted rounded w-3/4" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.length > 0 ? (
              <div className="space-y-4">
                {events.map(event => (
                  <div key={event.id} className="flex items-start gap-4">
                    <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary shrink-0">
                      <span className="text-xs font-medium uppercase">{event.date === 'Today' ? 'TDY' : event.date === 'Tomorrow' ? 'TMR' : event.date.substring(0, 3)}</span>
                      <span className="text-sm font-bold">{event.time.split(':')[0]}</span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{event.title}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {event.time} • {event.location}
                      </p>
                    </div>
                  </div>
                ))}
                <Button variant="ghost" className="w-full mt-2 text-sm" render={<Link href={`/${clubSlug}/portal/events`} />}>
                  View All Events <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground text-sm">
                No upcoming events scheduled.
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 col-span-1">
          {/* Pending Invoices */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Invoices</CardTitle>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-2xl font-bold">{isLoading ? "-" : pendingInvoicesCount}</div>
                  <p className="text-xs text-muted-foreground">
                    Requires your attention
                  </p>
                </div>
                <Button size="sm" variant={pendingInvoicesCount > 0 ? "default" : "outline"} render={<Link href={`/${clubSlug}/portal/invoices`} />}>
                  View Invoices
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* My Teams */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Teams & Groups</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2 mt-2">
                  <div className="h-8 bg-muted rounded animate-pulse" />
                  <div className="h-8 bg-muted rounded animate-pulse" />
                </div>
              ) : teams.length > 0 ? (
                <div className="space-y-2 mt-2">
                  {teams.map(team => (
                    <div key={team.id} className="flex items-center justify-between p-2 rounded-md bg-secondary/50">
                      <span className="text-sm font-medium">{team.name}</span>
                      <Badge variant="outline" className="text-xs">{team.role}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">Not assigned to any teams.</p>
              )}
            </CardContent>
          </Card>

          {/* Recent Announcements */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Recent Announcements</CardTitle>
              <Megaphone className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3 mt-2">
                  <div className="h-12 bg-muted rounded animate-pulse" />
                  <div className="h-12 bg-muted rounded animate-pulse" />
                </div>
              ) : announcements.length > 0 ? (
                <div className="space-y-3 mt-2">
                  {announcements.map(announcement => (
                    <div key={announcement.id} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium leading-none">{announcement.title}</p>
                        <span className="text-[10px] text-muted-foreground">{announcement.date}</span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{announcement.excerpt}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">No recent announcements.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
