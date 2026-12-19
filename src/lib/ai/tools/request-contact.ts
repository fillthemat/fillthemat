import { type InferToolOutput, tool } from "ai";
import { z } from "zod";
import type { AssistantContext } from "../context";

export function requestContact(ctx: AssistantContext) {
  return tool({
    description:
      "Gather a Lead Request when someone asks the school to contact them because they cannot or do not want to book a trial now (no matching trial offering, no workable trial occurrence, or an explicit 'contact me'). The platform asks for their consent before passing the request to the school. Collect name, age, and need first.",
    inputSchema: z.object({
      participantName: z.string().trim().min(1).max(80).optional(),
      participantAge: z.number().int().min(0).max(99).optional(),
      offeringId: z.string().uuid().optional(),
      statedNeed: z.string().trim().max(1000).optional(),
    }),
    execute: async (input) => {
      // An offering must be one of this school's active trial offerings. Another
      // school's id would otherwise reach the platform and fail the whole Turn.
      if (
        input.offeringId != null &&
        !ctx.catalog.offerings.some(
          (offering) => offering.id === input.offeringId && offering.active,
        )
      ) {
        return { ok: false as const, reason: "invalid" as const };
      }
      return {
        ok: true as const,
        participantName: input.participantName ?? null,
        participantAge: input.participantAge ?? null,
        offeringId: input.offeringId ?? null,
        statedNeed: input.statedNeed ?? null,
      };
    },
  });
}

type RequestContactOutput = InferToolOutput<ReturnType<typeof requestContact>>;
type RequestContactOk = Extract<RequestContactOutput, { ok: true }>;

export type LeadRequest = {
  participantName: RequestContactOk["participantName"];
  participantAge: RequestContactOk["participantAge"];
  trialOfferingId: RequestContactOk["offeringId"];
  statedNeed: RequestContactOk["statedNeed"];
};

export function leadRequestFromResult(
  output: RequestContactOutput | undefined,
): LeadRequest | null {
  if (!output?.ok) return null;
  return {
    participantName: output.participantName,
    participantAge: output.participantAge,
    trialOfferingId: output.offeringId,
    statedNeed: output.statedNeed,
  };
}
