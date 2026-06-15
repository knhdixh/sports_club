import { notFound } from "next/navigation";
import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type { ClubDTO } from "@/lib/types";
import { getMember } from "@/features/members/service";
import { generateMembershipCard } from "@/features/members/cards";

export default async function MemberCardPage({
  params,
}: {
  params: Promise<{ clubSlug: string; memberId: string }>;
}) {
  const { clubSlug, memberId } = await params;
  const supabase = await createClient();

  const { data: clubRow } = await supabase
    .from("clubs")
    .select("id,name,subdomain,address,settings,created_at,updated_at")
    .eq("subdomain", clubSlug)
    .single();

  if (!clubRow) {
    notFound();
  }

  const club = {
    id: clubRow.id,
    name: clubRow.name,
    subdomain: clubRow.subdomain,
    address: clubRow.address,
    settings: clubRow.settings,
    createdAt: clubRow.created_at,
    updatedAt: clubRow.updated_at,
  } satisfies ClubDTO;

  const member = await getMember(memberId, club.id);

  if (!member) {
    notFound();
  }

  const card = await generateMembershipCard(member, club);

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Membership Card</h1>
          <p className="text-muted-foreground">QR-enabled digital membership card for member portal use.</p>
        </div>
        <Badge variant="outline">Valid until {new Date(card.validUntil).toLocaleDateString()}</Badge>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>{card.clubName}</CardTitle>
          <CardDescription>{card.memberName} • {card.memberId}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
          <div
            className="rounded-3xl border bg-slate-950 p-6 text-slate-50 shadow-sm"
            dangerouslySetInnerHTML={{ __html: card.templateHtml }}
          />
          <div className="flex flex-col items-center gap-3 rounded-3xl border p-4">
            <Image src={card.qrDataUrl} alt="Membership QR code" width={224} height={224} className="h-56 w-56 rounded-2xl bg-white p-3" />
            <div className="text-center text-sm text-muted-foreground">
              Scan to verify member, club, and expiry.
            </div>
            <a
              href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(card.templateSvg)}`}
              download={`${card.memberId}-membership-card.svg`}
              className={buttonVariants({ variant: "secondary", className: "w-full" })}
            >
              Download SVG card
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
