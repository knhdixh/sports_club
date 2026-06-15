"use server";

import { adminClient } from "@/lib/supabase/admin";
import { sendEmail, type EmailTemplateName, type EmailTemplateDataMap } from "@/lib/email";

export async function enqueueEmail<T extends EmailTemplateName>(
  to: string,
  subject: string,
  template: T,
  data: EmailTemplateDataMap[T]
) {
  try {
    const { error } = await adminClient.from("email_queue").insert({
      to_email: to,
      subject,
      template,
      data,
      status: "pending",
    });

    if (error) {
      console.error("Failed to enqueue email, sending directly:", error);
      // Fallback to direct send if table doesn't exist or insert fails
      await sendEmail({ to, subject, template, data });
      return { success: true, queued: false };
    }

    return { success: true, queued: true };
  } catch (err) {
    console.error("Error in enqueueEmail:", err);
    // Fallback
    await sendEmail({ to, subject, template, data });
    return { success: true, queued: false };
  }
}

export async function processQueue(batchSize = 50) {
  try {
    // Fetch pending emails
    const { data: emails, error: fetchError } = await adminClient
      .from("email_queue")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(batchSize);

    if (fetchError) {
      console.error("Failed to fetch email queue:", fetchError);
      return { processed: 0, failed: 0, error: fetchError.message };
    }

    if (!emails || emails.length === 0) {
      return { processed: 0, failed: 0 };
    }

    let processed = 0;
    let failed = 0;

    for (const email of emails) {
      try {
        const result = await sendEmail({
          to: email.to_email,
          subject: email.subject,
          template: email.template as EmailTemplateName,
          data: email.data as EmailTemplateDataMap[EmailTemplateName],
        });

        if (result && result.error) {
          throw result.error;
        }

        // Update status to sent
        await adminClient
          .from("email_queue")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
          })
          .eq("id", email.id);

        processed++;
      } catch (err: unknown) {
        console.error(`Failed to send email ${email.id}:`, err);
        
        // Update status to failed
        await adminClient
          .from("email_queue")
          .update({
            status: "failed",
            error: err instanceof Error ? err.message : String(err),
          })
          .eq("id", email.id);

        failed++;
      }
    }

    return { processed, failed };
  } catch (err: unknown) {
    console.error("Error in processQueue:", err);
    return { processed: 0, failed: 0, error: err instanceof Error ? err.message : String(err) };
  }
}
