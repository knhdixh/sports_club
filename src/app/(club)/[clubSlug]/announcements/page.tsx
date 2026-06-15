"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format, parseISO } from "date-fns";
import { Megaphone, Plus, Trash2, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { listAnnouncements, createAnnouncement, deleteAnnouncement } from "@/features/communication/announcements";

const formSchema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters").max(100, "Title must be less than 100 characters"),
  body: z.string().min(10, "Body must be at least 10 characters"),
  targetType: z.enum(["all", "team", "role"]),
  targetValue: z.string().optional(),
}).refine(data => {
  if (data.targetType !== "all" && !data.targetValue) {
    return false;
  }
  return true;
}, {
  message: "Target value is required for specific team or role",
  path: ["targetValue"],
});

type TargetAudience = {
  all?: boolean;
  teamId?: string;
  roles?: string[];
};

type Announcement = {
  id: string;
  title: string;
  body: string;
  sent_at: string | null;
  created_at: string;
  target_audience: TargetAudience;
};

export default function AnnouncementsPage() {
  const { data: session } = useSession();
  const params = useParams();
  const clubSlug = typeof params?.clubSlug === "string" ? params.clubSlug : "";
  
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      body: "",
      targetType: "all",
      targetValue: "",
    },
  });

  const targetType = form.watch("targetType");

  const loadAnnouncements = React.useCallback(async () => {
    if (!clubSlug) return;
    setIsLoading(true);
    try {
      const { data } = await listAnnouncements(clubSlug);
      setAnnouncements(data as Announcement[]);
    } catch (error) {
      console.error("Failed to load announcements", error);
      toast.error("Failed to load announcements");
    } finally {
      setIsLoading(false);
    }
  }, [clubSlug]);

  React.useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!session?.user?.id || !clubSlug) return;
    
    setIsSubmitting(true);
    try {
      let target: TargetAudience = { all: true };
      if (values.targetType === "team" && values.targetValue) {
        target = { teamId: values.targetValue };
      } else if (values.targetType === "role" && values.targetValue) {
        target = { roles: [values.targetValue] };
      }

      await createAnnouncement(clubSlug, {
        title: values.title,
        body: values.body,
        authorId: session.user.id,
        target,
      });
      
      toast.success("Announcement sent successfully");
      setIsDialogOpen(false);
      form.reset();
      loadAnnouncements();
    } catch (error) {
      console.error("Failed to create announcement", error);
      toast.error("Failed to send announcement");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!clubSlug) return;
    
    if (!confirm("Are you sure you want to delete this announcement?")) return;
    
    setIsDeleting(id);
    try {
      await deleteAnnouncement(id, clubSlug);
      toast.success("Announcement deleted");
      loadAnnouncements();
    } catch (error) {
      console.error("Failed to delete announcement", error);
      toast.error("Failed to delete announcement");
    } finally {
      setIsDeleting(null);
    }
  };

  const formatTarget = (target: TargetAudience) => {
    if (!target || target.all) return <Badge variant="secondary">All Members</Badge>;
    if (target.teamId) return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">Team</Badge>;
    if (target.roles) return <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20">Role: {target.roles.join(", ")}</Badge>;
    return <Badge variant="secondary">Custom</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Announcements</h2>
          <p className="text-muted-foreground">
            Manage and send announcements to club members.
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Announcement
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[525px]">
            <DialogHeader>
              <DialogTitle>Create Announcement</DialogTitle>
              <DialogDescription>
                Send a new announcement to your members. They will receive an email notification.
              </DialogDescription>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Important Update: Training Schedule" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="body"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Message</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Write your announcement here..." 
                          className="min-h-[120px]"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="targetType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Target Audience</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select audience" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="all">All Members</SelectItem>
                            <SelectItem value="team">Specific Team</SelectItem>
                            <SelectItem value="role">Specific Role</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {targetType !== "all" && (
                    <FormField
                      control={form.control}
                      name="targetValue"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{targetType === "team" ? "Team ID" : "Role"}</FormLabel>
                          <FormControl>
                            {targetType === "role" ? (
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select role" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="player">Player</SelectItem>
                                  <SelectItem value="coach">Coach</SelectItem>
                                  <SelectItem value="parent">Parent</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input placeholder="Enter team ID" {...field} />
                            )}
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
                
                <DialogFooter className="pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</>
                    ) : (
                      <><Send className="mr-2 h-4 w-4" /> Send Announcement</>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Announcement History</CardTitle>
          <CardDescription>Past announcements sent to members</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-muted rounded animate-pulse" />
              ))}
            </div>
          ) : announcements.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Megaphone className="mx-auto h-12 w-12 mb-4 opacity-20" />
              <p>No announcements found.</p>
              <Button variant="link" onClick={() => setIsDialogOpen(true)}>Create your first announcement</Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Sent Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {announcements.map((announcement) => (
                    <TableRow key={announcement.id}>
                      <TableCell className="font-medium">
                        <div className="flex flex-col">
                          <span>{announcement.title}</span>
                          <span className="text-xs text-muted-foreground line-clamp-1 max-w-[300px]">
                            {announcement.body}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatTarget(announcement.target_audience)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {announcement.sent_at 
                          ? format(parseISO(announcement.sent_at), "MMM d, yyyy h:mm a") 
                          : format(parseISO(announcement.created_at), "MMM d, yyyy h:mm a")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(announcement.id)}
                          disabled={isDeleting === announcement.id}
                        >
                          {isDeleting === announcement.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
