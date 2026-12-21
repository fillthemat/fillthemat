const AFFIRMATIVE_ANSWERS = new Set(["yes", "confirm", "yep", "ok", "sure"]);

/**
 * Parse a `confirm_booking:<intentId>` reply-button id back to the intent id.
 * Returns null for anything else (including the "choose another time" button).
 */
export function parseConfirmBookingButton(text: string | null): string | null {
  const trimmed = (text ?? "").trim();
  // SQL owns button construction; this is the inbound wire-protocol parser.
  const match = /^confirm_booking:(.*)$/.exec(trimmed);
  if (!match) return null;
  const intentId = match[1]!.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(intentId)
    ? intentId
    : null;
}

/**
 * Exact-affirmative text fallback (deterministic, no whitespace surprises):
 * only these lower-cased tokens confirm; everything else routes to the agent.
 */
export function isAffirmativeConfirmation(text: string | null): boolean {
  return AFFIRMATIVE_ANSWERS.has((text ?? "").trim().toLowerCase());
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parse a `share_contact:<id>` or `decline_contact:<id>` reply-button id, the
 * buttons SQL attaches to a WhatsApp Lead Request. Returns null for anything else.
 */
export function parseLeadConsentButton(
  text: string | null,
): { requestId: string; consent: boolean } | null {
  const match = /^(share|decline)_contact:(.*)$/.exec((text ?? "").trim());
  if (!match) return null;
  const requestId = match[2]!.trim();
  return UUID.test(requestId) ? { requestId, consent: match[1] === "share" } : null;
}
