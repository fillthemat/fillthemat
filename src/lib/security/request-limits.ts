// Pure request/assistant limits. Safe to import without a database connection.
export const MAX_CHAT_MESSAGES_PER_CONVERSATION = 30;
export const MAX_USER_MESSAGE_CHARS = 2000;
export const MAX_REQUEST_BYTES = 32_768;
export const MAX_AGENT_STEPS = 8;
// Web chat Turns that reach the model. Web chat is unauthenticated and every
// new resume token starts a conversation, so these bound what one client, or
// many clients at one school, can spend. A real family uses a handful.
export const WEB_TURNS_PER_IP_PER_HOUR = 40;
export const WEB_TURNS_PER_IP_PER_DAY = 120;
export const WEB_TURNS_PER_SCHOOL_PER_DAY = 600;
// Per model step. A trial-class reply is a few sentences; the cap bounds what
// a "write me an essay" prompt can spend.
export const MAX_REPLY_OUTPUT_TOKENS = 1024;

export function requestBodyTooLarge(contentLength: string | null): boolean {
  if (!contentLength) return false;
  const size = Number(contentLength);
  return Number.isFinite(size) && size > MAX_REQUEST_BYTES;
}
