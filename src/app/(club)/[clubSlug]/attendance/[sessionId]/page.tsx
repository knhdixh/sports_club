"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  QrCode, 
  Users, 
  Bell, 
  CheckSquare,
  AlertCircle
} from "lucide-react";

import { getSessionDetailsBySlug, markAllPresent, sendRemindersToAbsent } from "@/features/attendance/portal";
import { checkIn } from "@/features/attendance/checkin";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default function AttendanceSessionPage() {
  const params = useParams<{ clubSlug: string; sessionId: string }>();
  const [session, setSession] = React.useState<any>(null);
  const [participants, setParticipants] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);

  const fetchDetails = React.useCallback(async () => {
    try {
      if (!params) return;
        const data = await getSessionDetailsBySlug(params.clubSlug as string, params.sessionId as string);
      setSession(data.session);
      setParticipants(data.participants);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    } finally {
      setLoading(false);
    }
  }, [params]);

  React.useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleCheckIn = async (memberId: string) => {
    if (!params?.sessionId) return;
    try {
      setActionLoading(memberId);
      const result = await checkIn(params.sessionId as string, memberId, "manual");
      if (!result.success) {
        throw new Error(result.error);
      }
      await fetchDetails();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to check in");
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkAllPresent = async () => {
    if (!params?.sessionId) return;
    try {
      setActionLoading("all");
      await markAllPresent(params.sessionId as string);
      await fetchDetails();
    } catch (_err) {
      alert("Failed to mark all present");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendReminders = async () => {
    if (!params?.sessionId) return;
    try {
      setActionLoading("reminders");
      await sendRemindersToAbsent(params.sessionId as string);
      alert("Reminders sent successfully!");
    } catch (_err) {
      alert("Failed to send reminders");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading session...</div>;
  }

  if (error || !session) {
    return (
      <div className="p-8 text-center text-destructive flex flex-col items-center gap-2">
        <AlertCircle className="size-8" />
        <p>{error || "Session not found"}</p>
      </div>
    );
  }

  const presentCount = participants.filter(p => p.status === "present").length;
  const totalCount = participants.length;

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-20">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">{session.eventName}</h1>
          <Badge variant={session.status === "in_progress" ? "default" : "secondary"}>
            {session.status.replace("_", " ").toUpperCase()}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="size-4" />
            {format(new Date(session.date), "MMM d, yyyy")}
            {session.start_time && ` • ${session.start_time}`}
          </div>
          <div className="flex items-center gap-1">
            <Users className="size-4" />
            {session.coachName}
          </div>
        </div>
      </div>

      {/* Stats & Actions */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <div className="text-3xl font-bold text-primary">
              {presentCount} / {totalCount}
            </div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">
              Present
            </div>
          </CardContent>
        </Card>
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <Button variant="ghost" className="h-auto p-2 flex flex-col gap-2 hover:bg-primary/10 w-full">
              <QrCode className="size-8 text-primary" />
              <span className="text-xs font-medium">Scan QR</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <Button 
          variant="outline" 
          className="flex-1" 
          onClick={handleMarkAllPresent}
          disabled={actionLoading === "all" || session.status !== "in_progress"}
        >
          <CheckSquare className="mr-2 size-4" />
          Mark All Present
        </Button>
        <Button 
          variant="outline" 
          className="flex-1"
          onClick={handleSendReminders}
          disabled={actionLoading === "reminders"}
        >
          <Bell className="mr-2 size-4" />
          Remind Absent
        </Button>
      </div>

      {/* Participants List */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Participants</h2>
        <div className="grid gap-3">
          {participants.map((participant) => {
            const member = participant.members;
            const name = member ? `${member.first_name} ${member.last_name}` : "Unknown Member";
            const initials = member ? `${member.first_name?.[0] || ""}${member.last_name?.[0] || ""}` : "?";
            
            return (
              <Card key={participant.id} className="overflow-hidden">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar>
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="truncate">
                      <div className="font-medium truncate">{name}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        {participant.status === "present" ? (
                          <span className="text-green-600 flex items-center gap-1">
                            <CheckCircle2 className="size-3" /> Present
                          </span>
                        ) : participant.status === "late" ? (
                          <span className="text-yellow-600 flex items-center gap-1">
                            <Clock className="size-3" /> Late
                          </span>
                        ) : (
                          <span className="text-red-600 flex items-center gap-1">
                            <XCircle className="size-3" /> Absent
                          </span>
                        )}
                        {participant.checked_in_at && (
                          <span className="text-muted-foreground">
                            • {format(new Date(participant.checked_in_at), "h:mm a")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <Button
                    size="sm"
                    variant={participant.status === "present" ? "secondary" : "default"}
                    onClick={() => handleCheckIn(participant.member_id)}
                    disabled={actionLoading === participant.member_id || session.status !== "in_progress"}
                    className="shrink-0"
                  >
                    {actionLoading === participant.member_id ? "..." : 
                     participant.status === "present" ? "Undo" : "Check In"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          
          {participants.length === 0 && (
            <div className="text-center py-8 text-muted-foreground border rounded-xl border-dashed">
              No participants registered for this session.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
