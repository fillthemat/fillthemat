import "server-only";
import { endInactiveConversations } from "@/lib/conversations/conversation-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { runEmailSendOnce } from "./deliveries";
import { type EmailSendDependencies, emailSendDependencies } from "./dependencies";

export async function createDueReminderDeliveries(now = new Date()) {
  const { data } = await createAdminClient()
    .rpc("enqueue_email_reminders", { p_now: now.toISOString() })
    .throwOnError();
  return data ?? 0;
}

/** Queues last week's owner reports; replays and opted-out schools queue nothing. */
export async function createDueWeeklyReports(now = new Date()) {
  const { data } = await createAdminClient()
    .rpc("enqueue_weekly_owner_reports", { p_now: now.toISOString() })
    .throwOnError();
  return data ?? 0;
}

export async function runMaintenance(overrides: Partial<EmailSendDependencies> = {}) {
  const dependencies = emailSendDependencies(overrides);
  const client = createAdminClient();
  const { data: run } = await client
    .from("cron_runs")
    .insert({ started_at: dependencies.now().toISOString() })
    .select()
    .single()
    .throwOnError();
  if (!run) throw new Error("failed to create cron run");
  const errors: unknown[] = [];
  // Each step runs even if an earlier one fails, so waiting email always gets its daily send.
  const attempt = async <T>(step: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await step();
    } catch (error) {
      errors.push(error);
      return fallback;
    }
  };
  const reminderCount = await attempt(() => createDueReminderDeliveries(dependencies.now()), 0);
  const weeklyReportCount = await attempt(() => createDueWeeklyReports(dependencies.now()), 0);
  const sends = await attempt(() => runEmailSendOnce(run.id, dependencies), null);
  const endedConversationCount = await attempt(
    () => endInactiveConversations(dependencies.now()),
    0,
  );
  const { data } = await client
    .from("cron_runs")
    .update({
      finished_at: dependencies.now().toISOString(),
      reminder_count: reminderCount,
      weekly_report_count: weeklyReportCount,
      sent_count: sends?.sent ?? 0,
      failed_count: sends ? sends.retrying + sends.dead : 0,
      ended_conversation_count: endedConversationCount,
      result: errors.length > 0 ? "error" : "success",
      error_summary:
        errors.length > 0 ? errors.map(errorMessage).join("; ").slice(0, 500) : undefined,
    })
    .eq("id", run.id)
    .select()
    .single()
    .throwOnError();
  // The route must still answer with an error, or a failed step would look like a clean run.
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, errors.map(errorMessage).join("; "));
  if (!data) throw new Error("failed to finish cron run");
  return data;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "maintenance_failed";
}
