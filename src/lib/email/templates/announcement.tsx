import { EmailShell } from "./shell";

export function AnnouncementEmail({
  clubName = "Sports Club",
  title,
  body,
  unsubscribeUrl = "{{unsubscribeUrl}}",
}: {
  clubName?: string;
  title: string;
  body: string;
  unsubscribeUrl?: string;
}) {
  return (
    <EmailShell
      clubName={clubName}
      title={title}
      unsubscribeUrl={unsubscribeUrl}
      footerText={`${clubName} announcement update`}
    >
      <div style={{ whiteSpace: "pre-wrap" }}>{body}</div>
    </EmailShell>
  );
}
