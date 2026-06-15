"use client";

import * as React from "react";
import Image from "next/image";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

import { updateClubSettings, uploadClubLogo } from "@/features/clubs/settings";
import type { ClubDTO, ClubLanguage } from "@/lib/types";

const clubSettingsFormSchema = z.object({
  name: z.string().trim().min(1, "Club name is required").max(200),
  address: z.string().trim().max(500).optional(),
  subdomain: z.string().trim().min(1),
  defaultLanguage: z.enum(["en", "fi"]),
  timezone: z.string().trim().min(1, "Timezone is required"),
});

type ClubSettingsFormValues = z.infer<typeof clubSettingsFormSchema>;

type ClubSettingsData = {
  logoUrl?: string | null;
  defaultLanguage?: ClubLanguage;
  timezone?: string;
};

const LANGUAGE_OPTIONS: Array<{ value: ClubLanguage; label: string }> = [
  { value: "en", label: "English" },
  { value: "fi", label: "Finnish" },
];

const TIMEZONE_OPTIONS = [
  "UTC",
  "Europe/Helsinki",
  "Europe/Stockholm",
  "Europe/Copenhagen",
  "Europe/Oslo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
];

function getClubSettings(club: ClubDTO): ClubSettingsData {
  return (club.settings as ClubSettingsData) ?? {};
}

export function ClubSettingsForm({ club }: { club: ClubDTO }) {
  const [currentClub, setCurrentClub] = React.useState(club);
  const [selectedLogo, setSelectedLogo] = React.useState<File | null>(null);
  const [logoPreview, setLogoPreview] = React.useState<string | null>(getClubSettings(club).logoUrl ?? null);
  const [isSaving, setIsSaving] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const initialSettings = getClubSettings(currentClub);

  const form = useForm<ClubSettingsFormValues>({
    resolver: zodResolver(clubSettingsFormSchema),
    defaultValues: {
      name: currentClub.name,
      address: currentClub.address ?? "",
      subdomain: currentClub.subdomain,
      defaultLanguage: initialSettings.defaultLanguage ?? "en",
      timezone: initialSettings.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
    },
  });

  React.useEffect(() => {
    const settings = getClubSettings(currentClub);
    form.reset({
      name: currentClub.name,
      address: currentClub.address ?? "",
      subdomain: currentClub.subdomain,
      defaultLanguage: settings.defaultLanguage ?? "en",
      timezone: settings.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
    });
    setSelectedLogo(null);
    setLogoPreview(settings.logoUrl ?? null);
  }, [currentClub, form]);

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Logo must be an image");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo must be 5MB or smaller");
      event.target.value = "";
      return;
    }

    setSelectedLogo(file);

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      setLogoPreview(readerEvent.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: ClubSettingsFormValues) => {
    setIsSaving(true);

    try {
      let logoUrl = getClubSettings(currentClub).logoUrl ?? undefined;

      if (selectedLogo) {
        const uploaded = await uploadClubLogo(currentClub.id, selectedLogo);
        logoUrl = uploaded.logoUrl;
      }

      const updatedClub = await updateClubSettings(currentClub.id, {
        name: values.name,
        address: values.address?.trim() ? values.address.trim() : null,
        defaultLanguage: values.defaultLanguage,
        timezone: values.timezone,
        ...(logoUrl ? { logoUrl } : {}),
      });

      setCurrentClub(updatedClub);
      setSelectedLogo(null);
      setLogoPreview((updatedClub.settings as ClubSettingsData).logoUrl ?? null);
      toast.success("Club settings updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update club settings");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Club settings</h1>
        <p className="text-sm text-muted-foreground">Manage branding, location, and regional defaults.</p>
      </div>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Branding</CardTitle>
          <CardDescription>Update your club identity and logo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border bg-muted">
              {logoPreview ? (
                <Image src={logoPreview} alt="Club logo preview" width={80} height={80} className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-muted-foreground">No logo</span>
              )}
            </div>
            <div className="space-y-2">
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="mr-2 h-4 w-4" />
                Upload logo
              </Button>
              <p className="text-xs text-muted-foreground">PNG, JPG, or SVG. Max 5MB.</p>
              <input ref={fileInputRef} className="hidden" type="file" accept="image/*" onChange={handleLogoChange} />
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Club name</FormLabel>
                    <FormControl>
                      <Input placeholder="Club name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subdomain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subdomain</FormLabel>
                    <FormControl>
                      <Input readOnly disabled {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input placeholder="Street, city, country" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="defaultLanguage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default language</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select language" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {LANGUAGE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Timezone</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select timezone" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TIMEZONE_OPTIONS.map((timezone) => (
                            <SelectItem key={timezone} value={timezone}>
                              {timezone}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save settings
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
