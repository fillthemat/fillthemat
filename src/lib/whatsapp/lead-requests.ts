import "server-only";
import { generateId } from "ai";
import { randomUUID } from "node:crypto";
import { MAX_OUTBOUND_RECIPIENTS_PER_DAY } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/admin";

/** The pending Lead Request a typed "yes" would answer, if it hasn't expired. */
export async function getPendingLeadRequestId(conversationId: string, now = new Date()) {
  const { data } = await createAdminClient()
    .from("whatsapp_lead_requests")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("state", "pending")
    .gt("expires_at", now.toISOString())
    .maybeSingle()
    .throwOnError();
  return data?.id ?? null;
}

/**
 * Platform-only consent step. Only a "yes" creates the lead and queues the
 * owner email, under the same owner email budget as web leads.
 */
export async function answerWhatsAppLeadRequest(input: {
  schoolId: string;
  conversationId: string;
  generation: string;
  requestId: string;
  consent: boolean;
  waId: string;
  phoneNumberId: string;
  wamid: string;
  inboundMessageId: string;
  inboundText: string;
  now: Date;
}) {
  const { data } = await createAdminClient()
    .rpc("answer_whatsapp_lead_request", {
      p_school_id: input.schoolId,
      p_conversation_id: input.conversationId,
      p_generation: input.generation,
      p_wa_id: input.waId,
      p_phone_number_id: input.phoneNumberId,
      p_wamid: input.wamid,
      p_inbound_id: input.inboundMessageId,
      p_inbound_text: input.inboundText,
      p_reply_id: randomUUID(),
      p_reply_message_id: generateId(),
      p_request_id: input.requestId,
      p_consent: input.consent,
      p_owner_daily_limit: MAX_OUTBOUND_RECIPIENTS_PER_DAY,
      p_now: input.now.toISOString(),
    })
    .throwOnError();
  const result = data?.[0];
  if (!result) throw new Error("lead_consent_result_missing");
  return result;
}
