"use client";

import * as React from "react";
import { useRouter, useParams } from "next/navigation";
import { Loader2, Plus, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

import type { CourseDTO, EventDTO, PaginatedResponse } from "@/lib/types";

const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function EventsPage() {
  const router = useRouter();
  const params = useParams<{ clubSlug: string }>();
  const clubId = params?.clubSlug ?? "";

  const [courses, setCourses] = React.useState<CourseDTO[]>([]);
  const [events, setEvents] = React.useState<EventDTO[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = React.useState(true);
  const [isLoadingEvents, setIsLoadingEvents] = React.useState(true);

  React.useEffect(() => {
    async function fetchCourses() {
      try {
        const res = await fetch(`/api/clubs/${clubId}/courses`);
        if (!res.ok) throw new Error("Failed to fetch courses");
        const data: PaginatedResponse<CourseDTO> = await res.json();
        setCourses(data.data);
      } catch {
        toast.error("Failed to load courses");
      } finally {
        setIsLoadingCourses(false);
      }
    }

    async function fetchEvents() {
      try {
        const res = await fetch(`/api/clubs/${clubId}/events`);
        if (!res.ok) throw new Error("Failed to fetch events");
        const data: PaginatedResponse<EventDTO> = await res.json();
        setEvents(data.data);
      } catch {
        toast.error("Failed to load events");
      } finally {
        setIsLoadingEvents(false);
      }
    }

    if (clubId) {
      fetchCourses();
      fetchEvents();
    }
  }, [clubId]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const formatSchedule = (schedule: any) => {
    if (!schedule || typeof schedule !== "object") return "No schedule";
    return `${schedule.day?.toUpperCase()} ${schedule.startTime} - ${schedule.endTime}`;
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Events & Courses</h2>
      </div>

      <Tabs defaultValue="courses" className="space-y-4">
        <TabsList>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => router.push(`/c/${clubId}/events/courses/new`)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Course
              </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Courses</CardTitle>
        <CardDescription>Manage your club&apos;s courses and programs.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingCourses ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : courses.length === 0 ? (
                <div className="text-center p-8 text-muted-foreground">
                  No courses found. Create one to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Schedule</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Registrations</TableHead>
                      <TableHead>Fee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {courses.map((course) => (
                      <TableRow key={course.id}>
                        <TableCell className="font-medium">{course.name}</TableCell>
                        <TableCell>{formatSchedule(course.schedule)}</TableCell>
                        <TableCell>{course.capacity || "Unlimited"}</TableCell>
                        <TableCell>0 / {course.capacity || "∞"}</TableCell>
                        <TableCell>
                          {course.fee > 0 ? `${course.fee} ${course.currency}` : "Free"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={course.isActive ? "default" : "secondary"}>
                            {course.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => router.push(`/c/${clubId}/events/courses/${course.id}/edit`)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => router.push(`/c/${clubId}/events/events/new`)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Event
              </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Events</CardTitle>
              <CardDescription>Manage individual events and sessions.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingEvents ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : events.length === 0 ? (
                <div className="text-center p-8 text-muted-foreground">
                  No events found. Create one to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Visibility</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Registrations</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="font-medium">{event.name}</TableCell>
                        <TableCell>
                          {dateTimeFormatter.format(new Date(event.startDate))}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {event.visibility}
                          </Badge>
                        </TableCell>
                        <TableCell>{event.capacity || "Unlimited"}</TableCell>
                        <TableCell>0 / {event.capacity || "∞"}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => router.push(`/c/${clubId}/events/events/${event.id}/edit`)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
