import { bookingLinkRequestSchema, createBookingLink } from "@/lib/personal-agents/booking-link";
import {
  CACHE_NONE,
  failureResponse,
  invalidResponse,
  jsonResponse,
  publicApiRoute,
} from "@/lib/personal-agents/http";
import { BOOKING_LINK_LIMIT } from "@/lib/personal-agents/rate-limit";
import { requestBodyTooLarge } from "@/lib/security/request-limits";

/**
 * A booking confirmation link for a family to open and confirm themselves.
 * Creates no booking and stores nothing; see `createBookingLink`.
 */
export const POST = publicApiRoute(
  "/api/v1/schools/[slug]/booking-links",
  BOOKING_LINK_LIMIT,
  async (request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    if (requestBodyTooLarge(request.headers.get("content-length"))) {
      return Response.json({ error: "too_large" }, { status: 413 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failureResponse("invalid", "Body must be JSON");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return failureResponse("invalid", "Body must be a JSON object");
    }
    const parsed = bookingLinkRequestSchema.safeParse({ ...body, school: (await params).slug });
    if (!parsed.success) return invalidResponse(parsed.error);
    const result = await createBookingLink(parsed.data);
    if (!result.ok) return failureResponse(result.code);
    const { ok: _ok, ...link } = result;
    return jsonResponse(link, CACHE_NONE, 201);
  },
);
