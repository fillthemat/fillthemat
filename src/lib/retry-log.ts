import type { TerminalCause } from "./retry-policy";

export function deadEventFrom(
  row: {
    id: string;
    attempts: number;
    school_id: string | null;
    failure_reason: string | null;
    failure_code?: number | null;
    terminal_cause: string | null;
  },
  queue: "whatsapp_job" | "whatsapp_delivery" | "email_delivery",
  runId: string,
) {
  const terminalCause: TerminalCause =
    row.terminal_cause === "permanent"
      ? "permanent"
      : row.terminal_cause === "stale"
        ? "stale"
        : "attempts_exhausted";
  return {
    queue,
    id: row.id,
    schoolId: row.school_id,
    reason: row.failure_reason ?? "unknown_failure",
    code: row.failure_code,
    terminalCause,
    executions: row.attempts,
    runId,
  };
}

/** Call only after an atomic transition returned a changed row. Never pass error prose. */
export function logDeadTransition(event: {
  queue: "whatsapp_job" | "whatsapp_delivery" | "email_delivery";
  id: string;
  schoolId: string | null;
  reason: string;
  code?: number | null;
  terminalCause: TerminalCause;
  executions: number;
  runId: string;
}): void {
  // Explicitly select fields: passing a DB row must not leak its payload.
  console.error(
    JSON.stringify({
      event: "queue.dead",
      queue: event.queue,
      id: event.id,
      schoolId: event.schoolId,
      reason: /^[a-z][a-z_]{0,79}$/.test(event.reason) ? event.reason : "unknown_failure",
      terminalCause: event.terminalCause,
      ...(event.code != null && Number.isInteger(event.code) ? { code: event.code } : {}),
      executions: event.executions,
      runId: event.runId,
    }),
  );
}
