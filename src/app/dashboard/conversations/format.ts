/**
 * Turns stored assistant messages into what an owner reads: who said what, and
 * the moments the assistant offered a trial or to pass details on. Tool calls
 * that only look things up stay hidden.
 */

export type TranscriptItem =
  | { kind: "message"; key: string; speaker: "prospect" | "assistant"; text: string }
  | { kind: "event"; key: string; text: string }
  | { kind: "interrupted"; key: string };

type StoredMessage = {
  id: string;
  role: string;
  parts: unknown;
  completion: string;
};

type Part = { type?: unknown; text?: unknown; state?: unknown; output?: unknown };

function asParts(parts: unknown): Part[] {
  return Array.isArray(parts) ? (parts.filter((p) => p && typeof p === "object") as Part[]) : [];
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

function toolEvent(part: Part): string | undefined {
  if (part.state !== "output-available") return undefined;
  const output = record(part.output);
  if (output?.ok !== true) return undefined;
  if (part.type === "tool-prepare_booking") {
    const offering = record(output.offering)?.name;
    const slot = record(output.slot);
    const when =
      slot && typeof slot.localDateLabel === "string" && typeof slot.localTimeLabel === "string"
        ? ` on ${slot.localDateLabel} at ${slot.localTimeLabel}`
        : "";
    return typeof offering === "string"
      ? `Offered a trial: ${offering}${when}`
      : `Offered a trial${when}`;
  }
  if (part.type === "tool-request_contact") return "Offered to pass their details to you";
  return undefined;
}

/**
 * A WhatsApp reply-button tap arrives as the button's id, such as
 * `confirm_booking:<intent id>`, and is stored that way so the worker can act on
 * it. Show the owner the button the family tapped instead of the raw id. The
 * titles match the buttons built in supabase/schemas/functions/whatsapp-turns.sql.
 */
function buttonTapLabel(text: string): string | undefined {
  const id = text.trim();
  if (/^confirm_booking:/.test(id)) return "Tapped “Confirm booking”";
  if (id === "choose_another_time") return "Tapped “Choose another time”";
  return undefined;
}

export function transcriptItems(messages: StoredMessage[]): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const speaker = message.role === "user" ? "prospect" : "assistant";
    let text = "";
    const flush = (index: number) => {
      const trimmed = speaker === "prospect" ? (buttonTapLabel(text) ?? text.trim()) : text.trim();
      if (trimmed)
        items.push({ kind: "message", key: `${message.id}:${index}`, speaker, text: trimmed });
      text = "";
    };
    asParts(message.parts).forEach((part, index) => {
      if (part.type === "text" && typeof part.text === "string") {
        text += part.text;
        return;
      }
      const event = toolEvent(part);
      if (event) {
        flush(index);
        items.push({ kind: "event", key: `${message.id}:${index}`, text: event });
      }
    });
    flush(-1);
    if (message.role === "assistant" && message.completion !== "complete") {
      items.push({ kind: "interrupted", key: `${message.id}:interrupted` });
    }
  }
  return items;
}

/** The first line of a message's text, for the inbox list. */
export function messagePreview(parts: unknown, maxLength = 140): string {
  let text = asParts(parts)
    .map((part) => (part.type === "text" && typeof part.text === "string" ? part.text : ""))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  text = buttonTapLabel(text) ?? text;
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function channelLabel(conversation: { wa_id_hash: string | null }): string {
  return conversation.wa_id_hash ? "WhatsApp" : "Web chat";
}

export function visitorName(contact: { name: string } | null): string {
  return contact?.name ?? "Visitor";
}
