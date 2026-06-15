"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, ArrowLeft, UserPlus, UserMinus } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import {
  getClubId,
  getEventAction,
  getWaitlistAction,
  promoteFromWaitlistAction,
  removeFromWaitlistAction,
} from "../actions";

import type { EventDTO } from "@/lib/types";
import type { WaitlistWithMember } from "@/features/events/registration";

const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function WaitlistPage() {
  const params = useParams<{ clubSlug: string; eventId: string }>();
  const router = useRouter();
  const clubSlug = params?.clubSlug ?? "";
  const eventId = params?.eventId ?? "";

  const [event, setEvent] = React.useState<EventDTO | null>(null);
  const [waitlist, setWaitlist] = React.useState<WaitlistWithMember[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isProcessing, setIsProcessing] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    if (!clubSlug || !eventId) return;
    try {
      const clubId = await getClubId(clubSlug);
      if (!clubId) throw new Error("Club not found");

      const [eventData, wait] = await Promise.all([
        getEventAction(clubId, eventId),
        getWaitlistAction(eventId),
      ]);

      setEvent(eventData);
      setWaitlist(wait);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load waitlist");
    } finally {
      setIsLoading(false);
    }
  }, [clubSlug, eventId]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePromote = async (memberId: string) => {
    setIsProcessing(memberId);
    try {
      await promoteFromWaitlistAction(eventId, memberId);
      toast.success("Member promoted to registered");
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to promote member");
    } finally {
      setIsProcessing(null);
    }
  };

  const handleRemove = async (memberId: string) => {
    setIsProcessing(memberId);
    try {
      await removeFromWaitlistAction(eventId, memberId);
      toast.success("Member removed from waitlist");
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to remove member");
    } finally {
      setIsProcessing(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
        <h2 className="text-2xl font-bold">Event not found</h2>
        <Button variant="outline" onClick={() => router.push(`/${clubSlug}/events`)}>
          Back to Events
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 max-w-5xl mx-auto">
      <div className="flex items-center space-x-4">
        <Button variant="ghost" size="icon" render={<Link href={`/${clubSlug}/events/${eventId}`} />}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-3xl font-bold tracking-tight">Waitlist: {event.name}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Waitlist Management</CardTitle>
          <CardDescription>
            Members are automatically promoted when spots open up. You can also manually promote or remove members.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {waitlist.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              The waitlist is currently empty.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">Position</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>Joined At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {waitlist.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono">
                        #{item.position}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.member.firstName} {item.member.lastName}
                    </TableCell>
                    <TableCell>
                      {dateTimeFormatter.format(new Date(item.joinedAt))}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePromote(item.memberId)}
                        disabled={isProcessing === item.memberId}
                      >
                        {isProcessing === item.memberId ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserPlus className="h-4 w-4 mr-1" />
                        )}
                        Promote
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleRemove(item.memberId)}
                        disabled={isProcessing === item.memberId}
                      >
                        {isProcessing === item.memberId ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserMinus className="h-4 w-4 mr-1" />
                        )}
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
