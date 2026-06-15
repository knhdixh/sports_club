import { EmailShell } from "./shell";

export function VerificationEmail({
  clubName = "Sports Club",
  recipientName,
  verificationUrl,
  unsubscribeUrl = "{{unsubscribeUrl}}",
}: {
  clubName?: string;
  recipientName?: string;
  verificationUrl: string;
  unsubscribeUrl?: string;
}) {
  return (
    <EmailShell
      clubName={clubName}
      title="Verify your email"
      unsubscribeUrl={unsubscribeUrl}
      footerText="Questions? Reply to this email."
    >
      <p>Hello {recipientName ?? "there"},</p>
      <p>
        Please verify your email address to finish setting up your {clubName} account.
      </p>
      <p style={{ margin: "24px 0" }}>
        <a
          href={verificationUrl}
          style={{
            display: "inline-block",
            backgroundColor: "#2563eb",
            color: "#ffffff",
            textDecoration: "none",
            padding: "12px 18px",
            borderRadius: "10px",
            fontWeight: 600,
          }}
        >
          Verify email
        </a>
      </p>
      <p style={{ color: "#475569", fontSize: "14px" }}>
        If the button does not work, copy and paste this link:
        <br />
        <span style={{ wordBreak: "break-all" }}>{verificationUrl}</span>
      </p>
    </EmailShell>
  );
}
