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

export function InvoiceEmail({
  clubName = "Sports Club",
  invoiceNumber,
  amount,
  dueDate,
  paymentUrl,
  unsubscribeUrl = "{{unsubscribeUrl}}",
}: {
  clubName?: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  paymentUrl: string;
  unsubscribeUrl?: string;
}) {
  return (
    <html>
      <body style={shell.page}>
        <div style={shell.card}>
          <header style={shell.header}>
            <div style={{ fontSize: "12px", opacity: 0.8 }}>{clubName}</div>
            <h1 style={{ margin: "8px 0 0", fontSize: "24px" }}>Invoice {invoiceNumber}</h1>
          </header>
          <main style={shell.body}>
            <p>You have a new invoice from {clubName}.</p>
            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "16px",
              }}
            >
              <p style={{ margin: "0 0 8px" }}>
                <strong>Amount:</strong> {amount}
              </p>
              <p style={{ margin: "0 0 8px" }}>
                <strong>Due date:</strong> {dueDate}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Invoice:</strong> {invoiceNumber}
              </p>
            </div>
            <p>
              <a
                href={paymentUrl}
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
                Pay invoice
              </a>
            </p>
          </main>
          <footer style={shell.footer}>
            <div>Thank you for your prompt payment.</div>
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
