import {
  listTrialSlots,
  toTrialSlot,
  trialSlotsRequestSchema,
} from "@/lib/personal-agents/catalog";
import {
  CACHE_NONE,
  failureResponse,
  invalidResponse,
  jsonResponse,
  publicApiRoute,
  queryObject,
} from "@/lib/personal-agents/http";
import { READ_LIMIT } from "@/lib/personal-agents/rate-limit";

/** Open trial occurrences, computed as the landing page's Book Trial does. */
export const GET = publicApiRoute(
  "/api/v1/schools/[slug]/offerings/[offeringId]/slots",
  READ_LIMIT,
  async (
    request: Request,
    { params }: { params: Promise<{ slug: string; offeringId: string }> },
  ) => {
    const { slug, offeringId } = await params;
    const { age, ...rest } = queryObject(request);
    const parsed = trialSlotsRequestSchema.safeParse({
      ...rest,
      school: slug,
      offeringId,
      ...(age === undefined ? {} : { participantAge: Number(age) }),
    });
    if (!parsed.success) return invalidResponse(parsed.error);
    const result = await listTrialSlots(parsed.data);
    if (!result.ok) return failureResponse(result.code);
    return jsonResponse(
      { school: result.school, offering: result.offering, slots: result.slots.map(toTrialSlot) },
      CACHE_NONE,
    );
  },
);
