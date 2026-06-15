import { EmailShell } from "./shell";

export function WelcomeEmail({
  clubName = "Sports Club",
  recipientName,
  gettingStartedUrl,
  unsubscribeUrl = "{{unsubscribeUrl}}",
}: {
  clubName?: string;
  recipientName?: string;
  gettingStartedUrl: string;
  unsubscribeUrl?: string;
}) {
  return (
    <EmailShell
      clubName={clubName}
      title="Welcome aboard"
      unsubscribeUrl={unsubscribeUrl}
      footerText="We are glad to have you here."
    >
      <p>Hello {recipientName ?? "there"},</p>
      <p>
        Welcome to {clubName}. Here is a quick getting started guide to help you move
        fast.
      </p>
      <p style={{ margin: "24px 0" }}>
        <a href={gettingStartedUrl} style={{ color: "#2563eb", fontWeight: 600 }}>
          Open the getting started guide
        </a>
      </p>
    </EmailShell>
  );
}
