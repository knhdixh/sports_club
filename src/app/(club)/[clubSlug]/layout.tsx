import * as React from "react";
import { ClubLayout } from "@/components/layout/club-layout";

export default async function ClubSlugLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clubSlug: string }>;
}) {
  const { clubSlug } = await params;
  return (
    <ClubLayout clubSlug={clubSlug}>
      {children}
    </ClubLayout>
  );
}
