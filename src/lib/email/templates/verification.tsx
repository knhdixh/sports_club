const shell = {
  page: {
    margin: 0,
    padding: "32px 0",
    backgroundColor: "#f8fafc",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  card: {
    maxWidth: "640px",
    margin: "0 auto",
    backgroundColor: "#ffffff",
    borderRadius: "16px",
    overflow: "hidden",
    border: "1px solid #e2e8f0",
  },
  header: {
    padding: "24px 32px",
    backgroundColor: "#0f172a",
    color: "#ffffff",
  },
  body: {
    padding: "32px",
    color: "#0f172a",
    lineHeight: 1.6,
  },
  footer: {
    padding: "24px 32px",
    borderTop: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: "12px",
  },
};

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
    <html>
      <body style={shell.page}>
        <div style={shell.card}>
          <header style={shell.header}>
            <div style={{ fontSize: "12px", opacity: 0.8 }}>{clubName}</div>
            <h1 style={{ margin: "8px 0 0", fontSize: "24px" }}>
              Verify your email
            </h1>
          </header>
          <main style={shell.body}>
            <p>Hello {recipientName ?? "there"},</p>
            <p>
              Please verify your email address to finish setting up your {clubName} account.
            </p>
            <p>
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
          </main>
          <footer style={shell.footer}>
            <div>Questions? Reply to this email.</div>
            <div>
              <a href={unsubscribeUrl} style={{ color: "#64748b" }}>
                Unsubscribe
              </a>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
