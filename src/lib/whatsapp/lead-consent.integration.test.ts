import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/whatsapp/route";
import * as assistant from "@/lib/ai/assistant";
import * as conversations from "@/lib/conversations/conversation-store";
import { hashWaId } from "@/lib/crypto";
import { MAX_OUTBOUND_RECIPIENTS_PER_DAY } from "@/lib/security/limits";
import { authSql, loadLocalEnv, requireRow } from "@/test/integration-env";
import { deletePublicSchoolOwner, seedPublicSchool } from "@/test/seed-public-school";
import { post, textInboundPayload } from "@/test/whatsapp-webhook";
import { answerWhatsAppLeadRequest } from "./lead-requests";
import { commitWhatsAppTurn, type PreparedEffect } from "./turn-store";
import { drainWhatsAppJobs } from "./worker";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
loadLocalEnv();
const sql = authSql();
const now = new Date();
const schools: Array<{ ownerId: string; phone: string; schoolId: string; offeringId: string }> = [];

async function school(name: string) {
  const ownerId = randomUUID();
  const phone = randomUUID();
  const seeded = await seedPublicSchool(sql, {
    ownerId,
    slug: ownerId,
    name,
    publishedAt: now,
    offerings: [{ name: "Karate" }],
  });
  await sql`INSERT INTO public.whatsapp_connections (school_id, phone_number_id, state) VALUES (${seeded.schoolId}, ${phone}, 'live')`;
  const row = {
    ownerId,
    phone,
    schoolId: seeded.schoolId,
    offeringId: requireRow(seeded.offeringIds[0], "offering"),
  };
  schools.push(row);
  return row;
}

let dojo: Awaited<ReturnType<typeof school>>;
beforeAll(async () => {
  dojo = await school("Consent Dojo");
});
afterAll(async () => {
  for (const row of schools) {
    await sql`DELETE FROM public.whatsapp_jobs WHERE phone_number_id = ${row.phone}`;
    await deletePublicSchoolOwner(sql, row.ownerId);
  }
  await sql.end();
});

/** A conversation whose assistant Turn just proposed a Lead Request. */
async function proposed(at = dojo, waId = randomUUID()) {
  const conversation = await conversations.findOrCreateConversation({
    schoolId: at.schoolId,
    identity: { channel: "whatsapp", waId },
    now,
  });
  const lock = requireRow(
    await conversations.claimGeneration(at.schoolId, conversation.id, { now }),
    "generation",
  );
  const base = {
    schoolId: at.schoolId,
    conversationId: conversation.id,
    generation: lock.generation,
    waId,
    phoneNumberId: at.phone,
    now,
  };
  const effect: PreparedEffect = {
    kind: "lead_request",
    contactName: "Sam",
    participantName: "Sam",
    participantAge: 9,
    trialOfferingId: at.offeringId,
    statedNeed: "Saturday mornings only",
  };
  const committed = await commitWhatsAppTurn({
    ...base,
    wamid: randomUUID(),
    inboundMessageId: randomUUID(),
    inboundText: "Can someone call me about Saturdays?",
    replyText: "I can pass this to the school.",
    effect,
  });
  const requestId = requireRow(committed.lead_request_id, "lead request");
  const answer = (consent: boolean, overrides: { requestId?: string; now?: Date } = {}) =>
    answerWhatsAppLeadRequest({
      ...base,
      requestId,
      consent,
      wamid: randomUUID(),
      inboundMessageId: randomUUID(),
      inboundText: `${consent ? "share" : "decline"}_contact:${requestId}`,
      ...overrides,
    });
  return { ...base, requestId, answer, release: lock.release };
}

async function counts(at = dojo) {
  const [row] = await sql`SELECT
    (SELECT count(*)::int FROM public.leads WHERE school_id = ${at.schoolId}) AS leads,
    (SELECT count(*)::int FROM public.contacts WHERE school_id = ${at.schoolId}) AS contacts,
    (SELECT count(*)::int FROM public.email_deliveries WHERE school_id = ${at.schoolId} AND kind = 'owner_lead') AS emails,
    (SELECT count(*)::int FROM public.funnel_events WHERE school_id = ${at.schoolId} AND event_type = 'lead_captured') AS events`;
  return requireRow(row, "counts");
}

async function requestState(id: string) {
  const [row] =
    await sql`SELECT state, lead_id FROM public.whatsapp_lead_requests WHERE id = ${id}`;
  return requireRow(row, "request");
}

describe("WhatsApp Lead Request consent", () => {
  it("Share my details creates the lead, contact, owner email and event once", async () => {
    const before = await counts();
    const flow = await proposed();
    expect(await counts()).toEqual(before);

    const shared = requireRow(await flow.answer(true), "answer");
    expect(shared).toMatchObject({ already_committed: false, outcome: "shared" });
    expect(shared.reply_text).toBe(
      "Thanks! I've shared your name, WhatsApp number and request with Consent Dojo so they can get back to you.",
    );
    const [lead] = await sql`SELECT * FROM public.leads WHERE id = ${shared.lead_id}`;
    expect(lead).toMatchObject({
      participant_name: "Sam",
      participant_age: 9,
      trial_offering_id: dojo.offeringId,
      stated_need: "Saturday mornings only",
    });
    expect(await requestState(flow.requestId)).toEqual({
      state: "shared",
      lead_id: shared.lead_id,
    });
    const [conversation] =
      await sql`SELECT contact_id FROM public.conversations WHERE id = ${flow.conversationId}`;
    expect(conversation?.contact_id).toBe(lead?.contact_id);
    expect(await counts()).toEqual({
      leads: before.leads + 1,
      contacts: before.contacts + 1,
      emails: before.emails + 1,
      events: before.events + 1,
    });
    const history = await conversations.loadTranscript(dojo.schoolId, flow.conversationId);
    expect(history.map((message) => message.role)).toEqual([
      "user",
      "assistant",
      "user",
      "assistant",
    ]);

    // A second tap on the same button shares nothing more.
    const again = requireRow(await flow.answer(true), "second tap");
    expect(again).toMatchObject({ outcome: "expired", lead_id: null });
    expect((await counts()).leads).toBe(before.leads + 1);
    await flow.release();
  });

  it("No thanks shares nothing", async () => {
    const before = await counts();
    const flow = await proposed();
    const declined = requireRow(await flow.answer(false), "answer");
    expect(declined).toMatchObject({ outcome: "declined", lead_id: null });
    expect(declined.reply_text).toContain("I haven't shared your details");
    expect(await requestState(flow.requestId)).toEqual({ state: "declined", lead_id: null });
    expect(await counts()).toEqual(before);
    // Declining is final: a later Share tap on the same request does nothing.
    expect(requireRow(await flow.answer(true), "late share")).toMatchObject({ outcome: "expired" });
    expect(await counts()).toEqual(before);
    await flow.release();
  });

  it("an expired, replaced or foreign request shares nothing", async () => {
    const before = await counts();
    const late = await proposed();
    const expired = requireRow(
      await late.answer(true, { now: new Date(now.getTime() + 31 * 60_000) }),
      "late",
    );
    expect(expired).toMatchObject({ outcome: "expired", lead_id: null, reply_message_id: null });
    expect(await requestState(late.requestId)).toMatchObject({ state: "expired" });
    await late.release();

    // Someone else's request id, typed into a different conversation.
    const victim = await proposed();
    const attacker = await proposed();
    expect(
      requireRow(await attacker.answer(true, { requestId: victim.requestId }), "foreign"),
    ).toMatchObject({ outcome: "expired", lead_id: null });
    expect(await requestState(victim.requestId)).toMatchObject({ state: "pending" });
    expect(
      requireRow(await attacker.answer(true, { requestId: randomUUID() }), "unknown"),
    ).toMatchObject({
      outcome: "expired",
    });
    await victim.release();
    await attacker.release();
    expect(await counts()).toEqual(before);
  });

  it("applies the owner lead email budget used by web leads", async () => {
    const busy = await school("Busy Dojo");
    const [settings] =
      await sql`SELECT notification_email FROM public.school_settings WHERE school_id = ${busy.schoolId}`;
    await sql`INSERT INTO public.email_deliveries (school_id, kind, recipient, provider_idempotency_key, payload)
      SELECT ${busy.schoolId}::uuid, 'owner_weekly_report', ${settings!.notification_email}, gen_random_uuid()::text, '{}'::jsonb
      FROM generate_series(1, ${MAX_OUTBOUND_RECIPIENTS_PER_DAY})`;
    const flow = await proposed(busy);
    const limited = requireRow(await flow.answer(true), "answer");
    expect(limited).toMatchObject({ outcome: "rate_limited", lead_id: null });
    expect(limited.reply_text).toContain("Busy Dojo can't take more contact requests today");
    expect((await counts(busy)).leads).toBe(0);
    expect(await requestState(flow.requestId)).toMatchObject({ state: "pending" });
    await flow.release();
  });

  it("ending the conversation expires its pending request", async () => {
    const flow = await proposed();
    await flow.release();
    await sql`UPDATE public.conversations SET ended_at = now(), end_reason = 'inactivity' WHERE id = ${flow.conversationId}`;
    expect(await requestState(flow.requestId)).toMatchObject({ state: "expired" });
  });
});

describe("WhatsApp Lead Request consent through the webhook and worker", () => {
  async function inbound(waId: string, text: string) {
    expect(
      (
        await POST(
          post(textInboundPayload({ phoneNumberId: dojo.phone, waId, wamid: randomUUID(), text })),
        )
      ).status,
    ).toBe(200);
    expect(
      await drainWhatsAppJobs(randomUUID(), 10, { phoneNumberIds: [dojo.phone] }),
    ).toMatchObject({ done: 1, retrying: 0, dead: 0 });
  }

  async function sentBodies(waId: string) {
    return (
      await sql`SELECT body, interactive_buttons FROM public.whatsapp_deliveries
        WHERE recipient_wa_id = ${waId} ORDER BY created_at`
    ).map((row) => ({ body: row.body as string, buttons: row.interactive_buttons }));
  }

  it.each([
    ["the Share my details button", (id: string) => `share_contact:${id}`],
    ["a typed yes", () => "yes"],
  ])("a Lead Request becomes a lead only after %s", async (_, consentText) => {
    const waId = randomUUID();
    const model = vi.spyOn(assistant, "completedReply").mockResolvedValueOnce({
      // A model that wrongly claims the hand-off already happened.
      text: "I've passed your details along and the school will contact you.",
      bookingIntent: null,
      leadRequest: {
        trialOfferingId: dojo.offeringId,
        participantName: "Robin",
        participantAge: 7,
        statedNeed: "Evenings after 6",
      },
      provenance: { modelId: "consent-test", platformInstructionsHash: "test" },
    });
    try {
      const before = await counts();
      await inbound(waId, "Please have someone contact me about evenings");
      expect(await counts()).toEqual(before);
      const [proposal] = await sentBodies(waId);
      expect(proposal?.body).toBe(
        "I've passed your details along and the school will contact you.\n\nCan I share your name, WhatsApp number and request with Consent Dojo so they can contact you?",
      );
      const [request] = await sql`SELECT r.id FROM public.whatsapp_lead_requests r
        JOIN public.conversations c ON c.id = r.conversation_id
        WHERE c.wa_id_hash = ${hashWaId(waId)} AND r.state = 'pending'`;
      const requestId = requireRow(request, "request").id as string;
      expect(proposal?.buttons).toEqual([
        { id: `share_contact:${requestId}`, title: "Share my details" },
        { id: `decline_contact:${requestId}`, title: "No thanks" },
      ]);

      await inbound(waId, consentText(requestId));
      expect(model).toHaveBeenCalledTimes(1);
      expect((await counts()).leads).toBe(before.leads + 1);
      expect(await requestState(requestId)).toMatchObject({ state: "shared" });
      expect((await sentBodies(waId)).at(-1)?.body).toContain("I've shared your name");
    } finally {
      model.mockRestore();
    }
  });
});
