import { Resend } from "resend";
import type { ReactNode } from "react";

import { AnnouncementEmail } from "./templates/announcement";
import { InvoiceEmail } from "./templates/invoice";
import { PasswordResetEmail } from "./templates/password-reset";
import { VerificationEmail } from "./templates/verification";
import { WelcomeEmail } from "./templates/welcome";

export const EMAIL_FROM =
  process.env.NODE_ENV === "production"
    ? "noreply@sports-club.app"
    : "onboarding@resend.dev";

const resendApiKey = process.env.RESEND_API_KEY;

const resend = resendApiKey ? new Resend(resendApiKey) : null;

export type EmailTemplateName =
  | "verification"
  | "welcome"
  | "password-reset"
  | "invoice"
  | "announcement";

export type VerificationEmailData = {
  clubName?: string;
  recipientName?: string;
  verificationUrl: string;
  unsubscribeUrl?: string;
};

export type WelcomeEmailData = {
  clubName?: string;
  recipientName?: string;
  gettingStartedUrl: string;
  unsubscribeUrl?: string;
};

export type PasswordResetEmailData = {
  clubName?: string;
  recipientName?: string;
  resetUrl: string;
  expiresInHours?: number;
  unsubscribeUrl?: string;
};

export type InvoiceEmailData = {
  clubName?: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  paymentUrl: string;
  unsubscribeUrl?: string;
};

export type AnnouncementEmailData = {
  clubName?: string;
  title: string;
  body: string;
  unsubscribeUrl?: string;
};

export type EmailTemplateDataMap = {
  verification: VerificationEmailData;
  welcome: WelcomeEmailData;
  "password-reset": PasswordResetEmailData;
  invoice: InvoiceEmailData;
  announcement: AnnouncementEmailData;
};

export const emailTemplates = {
  verification: (data: VerificationEmailData): ReactNode => (
    <VerificationEmail {...data} />
  ),
  welcome: (data: WelcomeEmailData): ReactNode => <WelcomeEmail {...data} />,
  "password-reset": (data: PasswordResetEmailData): ReactNode => (
    <PasswordResetEmail {...data} />
  ),
  invoice: (data: InvoiceEmailData): ReactNode => <InvoiceEmail {...data} />,
  announcement: (data: AnnouncementEmailData): ReactNode => (
    <AnnouncementEmail {...data} />
  ),
} satisfies {
  [K in EmailTemplateName]: (data: EmailTemplateDataMap[K]) => ReactNode;
};

export async function sendEmail<T extends EmailTemplateName>({
  to,
  subject,
  template,
  data,
}: {
  to: string | string[];
  subject: string;
  template: T;
  data: EmailTemplateDataMap[T];
}) {
  const react = (() => {
    switch (template) {
      case "verification":
        return emailTemplates.verification(data as VerificationEmailData);
      case "welcome":
        return emailTemplates.welcome(data as WelcomeEmailData);
      case "password-reset":
        return emailTemplates["password-reset"](
          data as PasswordResetEmailData,
        );
      case "invoice":
        return emailTemplates.invoice(data as InvoiceEmailData);
      case "announcement":
        return emailTemplates.announcement(data as AnnouncementEmailData);
    }
  })();

  if (!resend) {
    console.warn("RESEND_API_KEY is not set. Email would have been sent:", { to, subject, template });
    return { data: null, error: new Error("RESEND_API_KEY is not set") };
  }

  if (!resend) { console.warn("Email not sent because RESEND_API_KEY is missing"); return null; }
  return resend.emails.send({
    from: EMAIL_FROM,
    to,
    subject,
    react,
  });
}

export {
  AnnouncementEmail,
  InvoiceEmail,
  PasswordResetEmail,
  VerificationEmail,
  WelcomeEmail,
};
