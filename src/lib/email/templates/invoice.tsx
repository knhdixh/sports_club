import { EmailShell } from "./shell";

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
    <EmailShell
      clubName={clubName}
      title={`Invoice ${invoiceNumber}`}
      unsubscribeUrl={unsubscribeUrl}
      footerText="Thank you for your prompt payment."
    >
      <p>You have a new invoice from {clubName}.</p>
      <div
        style={{
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "24px",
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
    </EmailShell>
  );
}
