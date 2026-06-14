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
    <html>
      <body style={shell.page}>
        <div style={shell.card}>
          <header style={shell.header}>
            <div style={{ fontSize: "12px", opacity: 0.8 }}>{clubName}</div>
            <h1 style={{ margin: "8px 0 0", fontSize: "24px" }}>Welcome aboard</h1>
          </header>
          <main style={shell.body}>
            <p>Hello {recipientName ?? "there"},</p>
            <p>
              Welcome to {clubName}. Here is a quick getting started guide to help you move
              fast.
            </p>
            <p>
              <a href={gettingStartedUrl} style={{ color: "#2563eb", fontWeight: 600 }}>
                Open the getting started guide
              </a>
            </p>
          </main>
          <footer style={shell.footer}>
            <div>We are glad to have you here.</div>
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
