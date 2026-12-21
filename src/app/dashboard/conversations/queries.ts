import "server-only";
import { requireSchool } from "@/lib/auth/current-school";
import { createClient } from "@/lib/supabase/server";

export const PAGE_SIZE = 50;

// Exported so the access test runs the same embeds an owner's request does.
export const LIST_SELECT =
  "id, wa_id_hash, created_at, last_message_at, ended_at, contacts!conversations_contact_fk(name), message_count:messages(count), last_message:messages(role, parts), bookings(count)";
export const DETAIL_SELECT =
  "id, wa_id_hash, created_at, last_message_at, ended_at, end_reason, contacts!conversations_contact_fk(name, email, phone), bookings(id, status, start_at, offering_name_snapshot, participant_name_snapshot)";
export const MESSAGES_SELECT = "id, role, parts, completion, created_at";

/** Newest activity first. `before` is the last_message_at of the previous page's last row. */
export async function loadConversations(before: string | null) {
  const { school } = await requireSchool();
  const supabase = await createClient();
  let query = supabase
    .from("conversations")
    .select(LIST_SELECT)
    .eq("school_id", school.id)
    .not("last_message_at", "is", null)
    .order("last_message_at", { ascending: false })
    .order("created_at", { referencedTable: "last_message", ascending: false })
    .limit(1, { referencedTable: "last_message" })
    .limit(PAGE_SIZE);
  if (before) query = query.lt("last_message_at", before);

  const { data, error } = await query;
  if (error) throw error;
  return { conversations: data, timezone: school.timezone };
}

export async function loadConversation(id: string) {
  const { school } = await requireSchool();
  const supabase = await createClient();
  const { data: conversation, error } = await supabase
    .from("conversations")
    .select(DETAIL_SELECT)
    .eq("school_id", school.id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!conversation) return null;

  // Web chats end at 30 messages; WhatsApp has no hard cap, so read every page.
  const messages: {
    id: string;
    role: string;
    parts: unknown;
    completion: string;
    created_at: string;
  }[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error: messagesError } = await supabase
      .from("messages")
      .select(MESSAGES_SELECT)
      .eq("conversation_id", id)
      .order("created_at")
      .order("id")
      .range(offset, offset + 499);
    if (messagesError) throw messagesError;
    messages.push(...data);
    if (data.length < 500) break;
  }
  return { conversation, messages, timezone: school.timezone };
}
