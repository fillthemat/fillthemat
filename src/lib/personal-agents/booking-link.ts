import "server-only";
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { SchoolCatalog } from "@/lib/ai/context";
import { isAgeEligible, listOpenSlots } from "@/lib/schedule/occurrences";
import { getPublicSchoolBySlug, loadSchoolCatalog } from "@/lib/schools/public";
import { publicSchoolUrl } from "@/lib/site-url";
import { ageSchema, slugSchema } from "@/lib/validation";
import { type SchoolSummary, toTrialSlot, type TrialSlot } from "./catalog";

/**
 * A personal agent never books. It asks for a booking confirmation link: the
 * school's own booking page with the trial offering and trial occurrence
 * preselected. The family types their own details there and confirms through
 * the ordinary Book Trial path (`/api/bookings`), which keeps CAPTCHA,
 * idempotency, per-recipient quotas, age checks and capacity locking. Making a
 * link writes nothing and carries no personal data.
 */
export const BOOKING_LINK_TTL_MINUTES = 60;

export const bookingLinkRequestSchema = z
  .object({
    school: slugSchema.describe("The school's slug"),
    offeringId: z.string().uuid().describe("A trial offering ID from list_trial_offerings"),
    slotId: z.string().min(1).max(200).describe("A slotId from list_trial_slots"),
    participantAge: ageSchema
      .optional()
      .describe("The participant's age in years, checked against the class's age range"),
  })
  // Contact details belong on the school's page, typed by the family, never
  // in an agent's call: unknown keys such as `email` are refused.
  .strict();

export type BookingLinkRequest = z.infer<typeof bookingLinkRequestSchema>;

export type BookingLink = {
  ok: true;
  confirmationUrl: string;
  expiresAt: string;
  school: SchoolSummary;
  offering: { id: string; name: string };
  slot: TrialSlot;
  bookingCreated: false;
  nextStep: string;
};

export type BookingLinkFailure = {
  ok: false;
  code: "not_found" | "offering_not_found" | "ineligible" | "slot_unavailable";
};

const LINK_VERSION = "v1";

function signingKey(): Buffer | null {
  // Derived, not reused: an HKDF subkey of the server secret, labelled for
  // this purpose only. Rotating the secret only expires outstanding links.
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return null;
  return Buffer.from(hkdfSync("sha256", secret, "", "fillthemat:booking-link:v1", 32));
}

function signature(
  key: Buffer,
  fields: { slug: string; offeringId: string; slotId: string; expires: number },
) {
  return createHmac("sha256", key)
    .update([LINK_VERSION, fields.slug, fields.offeringId, fields.slotId, fields.expires].join("|"))
    .digest("base64url");
}

/** The `link` query value: `<expiry seconds>.<signature>`. */
export function signBookingLink(
  fields: { slug: string; offeringId: string; slotId: string },
  expiresAt: Date,
): string {
  const key = signingKey();
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  const expires = Math.floor(expiresAt.getTime() / 1000);
  return `${expires}.${signature(key, { ...fields, expires })}`;
}

/** True only for an unexpired link signed for exactly this school, class and slot. */
export function verifyBookingLink(
  fields: { slug: string; offeringId: string; slotId: string; link: string },
  now = new Date(),
): boolean {
  const key = signingKey();
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(fields.link);
  if (!key || !match) return false;
  const expires = Number(match[1]);
  if (expires * 1000 <= now.getTime()) return false;
  // Links are minted for at most the TTL; a far-future expiry is forged.
  if (expires * 1000 > now.getTime() + (BOOKING_LINK_TTL_MINUTES + 5) * 60_000) return false;
  const expected = Buffer.from(signature(key, { ...fields, expires }));
  const given = Buffer.from(match[2]!);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function bookingLinkUrl(
  fields: { slug: string; offeringId: string; slotId: string },
  link: string,
): string {
  const params = new URLSearchParams({
    class: fields.offeringId,
    slot: fields.slotId,
    link,
    utm_source: "ai-assistant",
    utm_medium: "personal-agent",
  });
  return `${publicSchoolUrl(fields.slug)}?${params}#book`;
}

type TrialCatalog = Pick<SchoolCatalog, "offerings" | "windows" | "occurrences">;

/** The active trial offering, and its slot if that is still open. */
function findOpenTrial(
  { offerings, windows, occurrences }: TrialCatalog,
  { offeringId, slotId, timezone }: { offeringId: string; slotId: string; timezone: string },
  now: Date,
) {
  const offering = offerings.find((row) => row.id === offeringId && row.active);
  const slot =
    offering &&
    listOpenSlots({ offeringId, timezone, windows, occurrences, now }).find(
      (row) => row.slotId === slotId,
    );
  return { offering, slot };
}

/**
 * Checks the request against the same School Catalog the landing page uses,
 * then returns a signed link. Never books, never stores anything.
 */
export async function createBookingLink(
  request: BookingLinkRequest,
  now = new Date(),
): Promise<BookingLink | BookingLinkFailure> {
  const school = await getPublicSchoolBySlug(request.school, { anonymous: true });
  if (!school) return { ok: false, code: "not_found" };
  const catalog = await loadSchoolCatalog(school.id, { anonymous: true });
  const { offering, slot } = findOpenTrial(catalog, { ...request, timezone: school.timezone }, now);
  if (!offering) return { ok: false, code: "offering_not_found" };
  if (request.participantAge != null && !isAgeEligible(request.participantAge, offering)) {
    return { ok: false, code: "ineligible" };
  }
  if (!slot) return { ok: false, code: "slot_unavailable" };

  const expiresAt = new Date(now.getTime() + BOOKING_LINK_TTL_MINUTES * 60_000);
  const fields = { slug: school.slug, offeringId: offering.id, slotId: slot.slotId };
  return {
    ok: true,
    confirmationUrl: bookingLinkUrl(fields, signBookingLink(fields, expiresAt)),
    expiresAt: expiresAt.toISOString(),
    school: {
      slug: school.slug,
      name: school.name,
      city: school.city,
      country: school.country,
      bookingPageUrl: publicSchoolUrl(school.slug),
    },
    offering: { id: offering.id, name: offering.name },
    slot: toTrialSlot(slot),
    bookingCreated: false,
    nextStep:
      "No booking has been made. Give this link to the person the trial is for (or their parent or guardian). They review the class and time, enter their own details and confirm on the school's page. Do not say the trial is booked until they have confirmed there.",
  };
}

/**
 * The trial a valid booking confirmation link preselects on the landing page,
 * or null when the link is missing, forged, expired or its slot has closed.
 */
export function resolveLinkedTrial(
  {
    slug,
    timezone,
    catalog,
    params,
  }: {
    slug: string;
    timezone: string;
    catalog: TrialCatalog;
    params: { class?: string; slot?: string; link?: string };
  },
  now = new Date(),
): { offeringId: string; slotId: string; offeringName: string } | null {
  const { class: offeringId, slot: slotId, link } = params;
  if (!offeringId || !slotId || !link) return null;
  if (!verifyBookingLink({ slug, offeringId, slotId, link }, now)) return null;
  const { offering, slot } = findOpenTrial(catalog, { offeringId, slotId, timezone }, now);
  return offering && slot ? { offeringId, slotId, offeringName: offering.name } : null;
}
