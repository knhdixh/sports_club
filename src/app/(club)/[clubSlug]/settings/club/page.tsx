import { notFound } from "next/navigation";

import { ClubServiceError, getClub } from "@/features/clubs/service";
import { assertUserCanManageClubSettings } from "@/features/clubs/settings";

import { ClubSettingsForm } from "./club-settings-form";

function ForbiddenState() {
  return (
    <div className="mx-auto w-full max-w-2xl rounded-lg border bg-background p-6">
      <h1 className="text-xl font-semibold">403 Forbidden</h1>
      <p className="mt-2 text-sm text-muted-foreground">You do not have permission to manage this club.</p>
    </div>
  );
}

export default async function ClubSettingsPage({
  params,
}: {
  params: Promise<{ clubSlug: string }>;
}) {
  const { clubSlug } = await params;
  const club = await getClub(clubSlug);

  if (!club) {
    notFound();
  }

  try {
    await assertUserCanManageClubSettings(club.id);
  } catch (error) {
    if (error instanceof ClubServiceError && (error.statusCode === 401 || error.statusCode === 403)) {
      return <ForbiddenState />;
    }

    throw error;
  }

  return <ClubSettingsForm club={club} />;
}
