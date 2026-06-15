/* eslint-disable @next/next/no-head-element */
import type { ReactNode } from "react";

const styles = {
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

export function EmailShell({
  clubName = "Sports Club",
  title,
  unsubscribeUrl = "{{unsubscribeUrl}}",
  children,
  footerText,
}: {
  clubName?: string;
  title: string;
  unsubscribeUrl?: string;
  children: ReactNode;
  footerText?: string;
}) {
  return (
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          {`
            @media (max-width: 640px) {
              .card {
                border-radius: 0 !important;
                border-left: none !important;
                border-right: none !important;
              }
              .header, .body, .footer {
                padding-left: 20px !important;
                padding-right: 20px !important;
              }
            }
          `}
        </style>
      </head>
      <body style={styles.page}>
        <div style={styles.card} className="card">
          <header style={styles.header} className="header">
            <div style={{ fontSize: "12px", opacity: 0.8 }}>{clubName}</div>
            <h1 style={{ margin: "8px 0 0", fontSize: "24px" }}>{title}</h1>
          </header>
          <main style={styles.body} className="body">
            {children}
          </main>
          <footer style={styles.footer} className="footer">
            {footerText && <div style={{ marginBottom: "12px" }}>{footerText}</div>}
            <div>
              <a href={unsubscribeUrl} style={{ color: "#64748b", textDecoration: "underline" }}>
                Unsubscribe
              </a>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
