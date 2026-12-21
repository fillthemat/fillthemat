import { getSchoolDetails, schoolRefSchema } from "@/lib/personal-agents/catalog";
import {
  CACHE_CATALOG,
  failureResponse,
  invalidResponse,
  jsonResponse,
  publicApiRoute,
} from "@/lib/personal-agents/http";
import { READ_LIMIT } from "@/lib/personal-agents/rate-limit";

/** A published school's public details and FAQs. */
export const GET = publicApiRoute(
  "/api/v1/schools/[slug]",
  READ_LIMIT,
  async (_request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const parsed = schoolRefSchema.safeParse({ school: (await params).slug });
    if (!parsed.success) return invalidResponse(parsed.error);
    const result = await getSchoolDetails(parsed.data.school);
    if (!result.ok) return failureResponse(result.code);
    return jsonResponse({ school: result.school }, CACHE_CATALOG);
  },
);
