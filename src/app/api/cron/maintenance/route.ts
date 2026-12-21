import { runMaintenance } from "@/lib/email/maintenance";
import { cronSecretMatches } from "@/lib/request";

export async function GET(request: Request) {
  if (!cronSecretMatches(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const run = await runMaintenance();
  return Response.json({
    id: run.id,
    result: run.result,
    sentCount: run.sent_count,
    failedCount: run.failed_count,
    reminderCount: run.reminder_count,
    endedConversationCount: run.ended_conversation_count,
    weeklyReportCount: run.weekly_report_count,
  });
}
