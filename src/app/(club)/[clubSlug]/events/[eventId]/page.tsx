"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, Calendar, Users, DollarSign, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import {
  getClubId,
  getCurrentMemberAction,
  getEventAction,
  getRegistrationsAction,
  getWaitlistAction,
  registerAction,
  cancelRegistrationAction,
} from "./actions";

import type { EventDTO } from "@/lib/types";
import type { RegistrationWithMember, WaitlistWithMember } from "@/features/events/registration";

const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function EventRegistrationPage() {
  const params = useParams<{ clubSlug: string; eventId: string }>();
  const router = useRouter();
  const clubSlug = params?.clubSlug ?? "";
  const eventId = params?.eventId ?? "";

  const [event, setEvent] = React.useState<EventDTO | null>(null);
  const [registrations, setRegistrations] = React.useState<RegistrationWithMember[]>([]);
  const [waitlist, setWaitlist] = React.useState<WaitlistWithMember[]>([]);
  const [currentMemberId, setCurrentMemberId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRegistering, setIsRegistering] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    if (!clubSlug || !eventId) return;
    try {
      const clubId = await getClubId(clubSlug);
      if (!clubId) throw new Error("Club not found");

      const [eventData, memberId, regs, wait] = await Promise.all([
        getEventAction(clubId, eventId),
        getCurrentMemberAction(clubId),
        getRegistrationsAction(eventId),
        getWaitlistAction(eventId),
      ]);

      setEvent(eventData);
      setCurrentMemberId(memberId);
      setRegistrations(regs);
      setWaitlist(wait);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load event details");
    } finally {
      setIsLoading(false);
    }
  }, [clubSlug, eventId]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRegister = async () => {
    if (!currentMemberId) {
      toast.error("You must be a member to register");
      return;
    }
    setIsRegistering(true);
    try {
      const result = await registerAction(eventId, currentMemberId);
      if (result.status === "waitlisted") {
        toast.success(`Added to waitlist at position ${result.waitlistPosition}`);
      } else {
        toast.success("Successfully registered for event");
      }
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to register");
    } finally {
      setIsRegistering(false);
    }
  };

  const handleCancel = async () => {
    if (!currentMemberId) return;
    setIsRegistering(true);
    try {
      await cancelRegistrationAction(eventId, currentMemberId);
      toast.success("Registration cancelled");
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to cancel registration");
    } finally {
      setIsRegistering(false);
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

  const activeRegistrations = registrations.filter((r) => r.status === "registered");
  const spotsRemaining = event.capacity ? event.capacity - activeRegistrations.length : null;
  const isFull = spotsRemaining !== null && spotsRemaining <= 0;
  
  const userRegistration = registrations.find((r) => r.memberId === currentMemberId);
  const userWaitlist = waitlist.find((w) => w.memberId === currentMemberId);
  const isRegistered = userRegistration?.status === "registered";
  const isWaitlisted = !!userWaitlist;

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 max-w-5xl mx-auto">
      <div className="flex items-center space-x-4">
        <Button variant="ghost" size="icon" onClick={() => router.push(`/${clubSlug}/events`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-3xl font-bold tracking-tight">{event.name}</h2>
        <Badge variant="outline" className="capitalize">
          {event.visibility}
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {event.description && (
                <p className="text-muted-foreground">{event.description}</p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center space-x-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>{dateTimeFormatter.format(new Date(event.startDate))}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span>{event.fee > 0 ? `${event.fee} ${event.currency}` : "Free"}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {event.capacity ? `${activeRegistrations.length} / ${event.capacity} registered` : `${activeRegistrations.length} registered (Unlimited)`}
                  </span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t p-6">
              <div>
                {isRegistered && (
                  <Badge variant="default" className="bg-green-600">You are registered</Badge>
                )}
                {isWaitlisted && (
                  <Badge variant="secondary">Waitlist Position: {userWaitlist.position}</Badge>
                )}
                {!isRegistered && !isWaitlisted && spotsRemaining !== null && (
                  <span className="text-sm text-muted-foreground">
                    {spotsRemaining > 0 ? `${spotsRemaining} spots remaining` : "Event is full"}
                  </span>
                )}
              </div>
              <div className="space-x-2">
                {(isRegistered || isWaitlisted) ? (
                  <Button variant="destructive" onClick={handleCancel} disabled={isRegistering}>
                    {isRegistering && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Cancel Registration
                  </Button>
                ) : (
                  <Button onClick={handleRegister} disabled={isRegistering || !currentMemberId}>
                    {isRegistering && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isFull ? "Join Waitlist" : "Register"}
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Attendees</CardTitle>
                <CardDescription>People who have registered for this event.</CardDescription>
              </div>
              <Button variant="outline" size="sm" render={<Link href={`/${clubSlug}/events/${eventId}/waitlist`} />}>
                Manage Waitlist
              </Button>
            </CardHeader>
            <CardContent>
              {activeRegistrations.length === 0 ? (
                <div className="text-center p-4 text-muted-foreground">
                  No one has registered yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Registered At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeRegistrations.map((reg) => (
                      <TableRow key={reg.id}>
                        <TableCell className="font-medium">
                          {reg.member.firstName} {reg.member.lastName}
                        </TableCell>
                        <TableCell>
                          {dateTimeFormatter.format(new Date(reg.registeredAt))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
