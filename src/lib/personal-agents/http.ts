import "server-only";
import { z } from "zod";
import { rateLimitedResponse, type RateLimitPolicy, rateLimitRequest } from "./rate-limit";

/** Expected failures of the public API and their HTTP statuses. */
export const FAILURE_STATUS = {
  invalid: 400,
  ineligible: 400,
  not_found: 404,
  offering_not_found: 404,
  slot_unavailable: 409,
} as const;

export type PublicApiFailure = keyof typeof FAILURE_STATUS;

export function failureResponse(code: PublicApiFailure, details?: string): Response {
  return Response.json(
    { error: code, ...(details ? { details } : {}) },
    { status: FAILURE_STATUS[code], headers: { "Cache-Control": "no-store" } },
  );
}

export function invalidResponse(error: z.ZodError): Response {
  return failureResponse("invalid", z.prettifyError(error));
}

/**
 * Catalog reads may be shared by the CDN for a minute; open trial times and
 * booking links never are, so they match the landing page at request time.
 */
export const CACHE_CATALOG = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
export const CACHE_NONE = "no-store";

export function jsonResponse(body: unknown, cacheControl: string, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}

/**
 * Wraps a public personal-agent route: applies the IP rate limit, and turns
 * unexpected errors into a logged 500 with no internals in the response.
 */
export function publicApiRoute<Context>(
  route: string,
  policy: RateLimitPolicy,
  handler: (request: Request, context: Context) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    const limited = rateLimitRequest(request, policy);
    if (!limited.ok) return rateLimitedResponse(limited);
    try {
      return await handler(request, context);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "request.failed",
          route,
          method: request.method,
          error: error instanceof Error ? error.name : "unknown",
        }),
      );
      return Response.json({ error: "internal_error" }, { status: 500 });
    }
  };
}

/** Query parameters as a plain object, dropping empty values. */
export function queryObject(request: Request): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of new URL(request.url).searchParams) {
    if (value !== "") result[key] = value;
  }
  return result;
}
