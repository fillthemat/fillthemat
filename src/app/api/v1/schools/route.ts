import { schoolSearchSchema, searchSchools } from "@/lib/personal-agents/catalog";
import {
  CACHE_CATALOG,
  invalidResponse,
  jsonResponse,
  publicApiRoute,
  queryObject,
} from "@/lib/personal-agents/http";
import { READ_LIMIT } from "@/lib/personal-agents/rate-limit";

/** Search published schools. Documented in `/openapi.json`. */
export const GET = publicApiRoute("/api/v1/schools", READ_LIMIT, async (request: Request) => {
  const parsed = schoolSearchSchema.safeParse(queryObject(request));
  if (!parsed.success) return invalidResponse(parsed.error);
  return jsonResponse({ schools: await searchSchools(parsed.data) }, CACHE_CATALOG);
});
