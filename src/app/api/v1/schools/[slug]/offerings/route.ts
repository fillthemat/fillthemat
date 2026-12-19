import { listTrialOfferings, schoolRefSchema } from "@/lib/personal-agents/catalog";
import {
  CACHE_CATALOG,
  failureResponse,
  invalidResponse,
  jsonResponse,
  publicApiRoute,
} from "@/lib/personal-agents/http";
import { READ_LIMIT } from "@/lib/personal-agents/rate-limit";

/** A published school's active trial offerings and weekly trial windows. */
export const GET = publicApiRoute(
  "/api/v1/schools/[slug]/offerings",
  READ_LIMIT,
  async (_request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const parsed = schoolRefSchema.safeParse({ school: (await params).slug });
    if (!parsed.success) return invalidResponse(parsed.error);
    const result = await listTrialOfferings(parsed.data.school);
    if (!result.ok) return failureResponse(result.code);
    return jsonResponse({ school: result.school, offerings: result.offerings }, CACHE_CATALOG);
  },
);
