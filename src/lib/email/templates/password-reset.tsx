import { EmailShell } from "./shell";

export function PasswordResetEmail({
  clubName = "Sports Club",
  recipientName,
  resetUrl,
  expiresInHours,
  unsubscribeUrl = "{{unsubscribeUrl}}",
}: {
  clubName?: string;
  recipientName?: string;
  resetUrl: string;
  expiresInHours?: number;
  unsubscribeUrl?: string;
}) {
  return (
    <EmailShell
      clubName={clubName}
      title="Reset your password"
      unsubscribeUrl={unsubscribeUrl}
      footerText="If you did not request this, ignore this email."
    >
      <p>Hello {recipientName ?? "there"},</p>
      <p>We received a password reset request for your {clubName} account.</p>
      <p style={{ margin: "24px 0" }}>
        <a
          href={resetUrl}
          style={{
            display: "inline-block",
            backgroundColor: "#dc2626",
            color: "#ffffff",
            textDecoration: "none",
            padding: "12px 18px",
            borderRadius: "10px",
            fontWeight: 600,
          }}
        >
          Reset password
        </a>
      </p>
      {expiresInHours ? (
        <p style={{ color: "#475569", fontSize: "14px" }}>
          This link expires in {expiresInHours} hours.
        </p>
      ) : null}
    </EmailShell>
  );
}
