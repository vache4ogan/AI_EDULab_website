import { StudentApplication } from "@/lib/types/domain";

export interface NotificationResult {
  sent: boolean;
  reason?: string;
}

/**
 * Optional email notification hook for notifying faculty supervisors when a
 * new student application arrives. Disabled by default in MVP; enable via
 * EMAIL_NOTIFICATIONS_ENABLED=true and EMAIL_WEBHOOK_URL (e.g., Resend / SMTP relay).
 */
export async function notifySupervisorAboutApplication(
  application: StudentApplication,
  supervisorContact?: string | null,
): Promise<NotificationResult> {
  const enabled = process.env.EMAIL_NOTIFICATIONS_ENABLED === "true";
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();

  if (!enabled || !webhookUrl || !supervisorContact) {
    return {
      sent: false,
      reason: "Email notifications are disabled or supervisor contact is not set",
    };
  }

  try {
    const parsedUrl = new URL(webhookUrl);
    if (
      parsedUrl.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && parsedUrl.protocol === "http:")
    ) {
      return { sent: false, reason: "Invalid webhook URL protocol" };
    }

    const response = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        to: supervisorContact,
        subject: `[Научный портал Иннополис] Новая заявка ${application.id}`,
        applicationId: application.id,
        researchTitle: application.researchTitle,
        labName: application.labName,
        studentFullName: application.studentFullName,
        studentEmail: application.studentEmail,
        universityName: application.universityName,
        createdAt: application.createdAt,
      }),
    });

    return {
      sent: response.ok,
      reason: response.ok ? undefined : `Webhook returned HTTP ${response.status}`,
    };
  } catch (error) {
    console.error("[EmailNotifier] Failed to dispatch notification:", error);
    return { sent: false, reason: "Notification dispatch failed" };
  }
}
