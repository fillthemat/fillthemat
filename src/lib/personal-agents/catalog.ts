import "server-only";
import { z } from "zod";
import { DAY_NAMES, toTimeValue } from "@/app/dashboard/settings/format";
import { isAgeEligible, listOpenSlots, type OpenSlot } from "@/lib/schedule/occurrences";
import { getPublicSchoolBySlug, type LandingSchool, loadSchoolCatalog } from "@/lib/schools/public";
import { publicSchoolUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { ageSchema, slugSchema } from "@/lib/validation";

/**
 * The School Catalog as personal agents see it. Every query uses the anonymous
 * Supabase client, so RLS shows only approved, published schools and their
 * active catalog, whatever cookies the request carries; queries also filter on
 * publication explicitly. Responses are built from allow-listed fields only.
 */

// Letters, digits, spaces and a little punctuation: no LIKE or PostgREST
// wildcards (`%`, `_`, `*`) can reach a filter.
const searchText = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[\p{L}\p{N} .'&-]+$/u, "Use letters, numbers, spaces and . ' & -");

export const schoolSearchSchema = z
  .object({
    query: searchText.optional().describe("Part of the school's name"),
    city: searchText.optional().describe("Part of the city name"),
    country: z
      .string()
      .regex(/^[A-Za-z]{2}$/, "Use a two-letter country code")
      .transform((value) => value.toUpperCase())
      .optional()
      .describe("ISO 3166-1 alpha-2 country code, such as US or GB"),
    discipline: searchText
      .optional()
      .describe("A martial art or class type, matched against trial class names and descriptions"),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).max(1000).default(0),
  })
  .strict();

export type SchoolSearch = z.infer<typeof schoolSearchSchema>;

export const schoolRefSchema = z
  .object({ school: slugSchema.describe("The school's slug") })
  .strict();

export const trialSlotsRequestSchema = z
  .object({
    school: slugSchema.describe("The school's slug"),
    offeringId: z.string().uuid().describe("A trial offering ID from list_trial_offerings"),
    participantAge: ageSchema
      .optional()
      .describe("The participant's age in years, to check the class's age range"),
  })
  .strict();

export type SchoolSummary = {
  slug: string;
  name: string;
  city: string | null;
  country: string;
  bookingPageUrl: string;
};

export type SchoolDetails = SchoolSummary & {
  timezone: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  trialGuidance: string | null;
  accessNotes: string | null;
  parkingNotes: string | null;
  pricing: string | null;
  faqs: { question: string; answer: string }[];
};

export type TrialOffering = {
  id: string;
  name: string;
  description: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  expectations: string | null;
  attire: string | null;
  weeklySchedule: {
    day: string;
    startTime: string;
    durationMinutes: number;
    label: string | null;
  }[];
};

export type TrialSlot = {
  slotId: string;
  startAt: string;
  endAt: string;
  timezone: string;
  localDate: string;
  localTime: string;
  remaining: number;
  label: string | null;
};

export type CatalogFailure = {
  ok: false;
  code: "not_found" | "offering_not_found" | "ineligible";
};

function summary(school: LandingSchool): SchoolSummary {
  return {
    slug: school.slug,
    name: school.name,
    city: school.city,
    country: school.country,
    bookingPageUrl: publicSchoolUrl(school.slug),
  };
}

function anonymousClient() {
  return createClient({ anonymous: true });
}

/**
 * Lists approved, published schools with at least one active trial offering,
 * since only those can take a trial booking.
 */
export async function searchSchools(search: SchoolSearch): Promise<SchoolSummary[]> {
  const supabase = await anonymousClient();
  let query = supabase
    .from("schools")
    .select("slug, school_profiles!inner(name, city, country), trial_offerings!inner(id)")
    .not("approved_at", "is", null)
    .not("published_at", "is", null)
    .eq("trial_offerings.active", true);
  if (search.query) query = query.ilike("school_profiles.name", `%${search.query}%`);
  if (search.city) query = query.ilike("school_profiles.city", `%${search.city}%`);
  if (search.country) query = query.eq("school_profiles.country", search.country);
  if (search.discipline) {
    // searchText admits no quotes, commas, parentheses or wildcards; quoting
    // keeps its dots and spaces from being read as PostgREST syntax.
    const pattern = `"*${search.discipline}*"`;
    query = query.or(`name.ilike.${pattern},description.ilike.${pattern}`, {
      referencedTable: "trial_offerings",
    });
  }
  const { data, error } = await query
    .order("slug")
    .range(search.offset, search.offset + search.limit - 1);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    slug: row.slug,
    name: row.school_profiles.name,
    city: row.school_profiles.city,
    country: row.school_profiles.country,
    bookingPageUrl: publicSchoolUrl(row.slug),
  }));
}

async function publicSchoolCatalog(slug: string) {
  const school = await getPublicSchoolBySlug(slug, { anonymous: true });
  if (!school) return null;
  return { school, catalog: await loadSchoolCatalog(school.id, { anonymous: true }) };
}

export async function getSchoolDetails(
  slug: string,
): Promise<{ ok: true; school: SchoolDetails } | CatalogFailure> {
  const found = await publicSchoolCatalog(slug);
  if (!found) return { ok: false, code: "not_found" };
  const { school, catalog } = found;
  return {
    ok: true,
    school: {
      ...summary(school),
      timezone: school.timezone,
      address: school.address,
      phone: school.phone,
      website: school.website,
      logoUrl: school.logoUrl,
      trialGuidance: school.trialGuidance,
      accessNotes: school.accessNotes,
      parkingNotes: school.parkingNotes,
      pricing: school.pricing,
      faqs: catalog.faqs.map((faq) => ({ question: faq.question, answer: faq.answer })),
    },
  };
}

export async function listTrialOfferings(
  slug: string,
): Promise<{ ok: true; school: SchoolSummary; offerings: TrialOffering[] } | CatalogFailure> {
  const found = await publicSchoolCatalog(slug);
  if (!found) return { ok: false, code: "not_found" };
  const { school, catalog } = found;
  return {
    ok: true,
    school: summary(school),
    offerings: catalog.offerings
      .filter((offering) => offering.active)
      .map((offering) => ({
        id: offering.id,
        name: offering.name,
        description: offering.description,
        minimumAge: offering.minimumAge,
        maximumAge: offering.maximumAge,
        expectations: offering.expectations,
        attire: offering.attire,
        weeklySchedule: catalog.windows
          .filter((window) => window.active && window.trialOfferingId === offering.id)
          .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute)
          .map((window) => ({
            day: DAY_NAMES[window.dayOfWeek] ?? "",
            startTime: toTimeValue(window.startMinute),
            durationMinutes: window.durationMinutes,
            label: window.label,
          })),
      })),
  };
}

export function toTrialSlot(slot: OpenSlot): TrialSlot {
  return {
    slotId: slot.slotId,
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    timezone: slot.timezone,
    localDate: slot.localDateLabel,
    localTime: slot.localTimeLabel,
    remaining: slot.remaining,
    label: slot.label,
  };
}

/**
 * Open trial occurrences, computed exactly as the landing page's Book Trial
 * does (`/api/slots`): same windows, occurrences, lead time and horizon.
 */
export async function listTrialSlots(
  request: z.infer<typeof trialSlotsRequestSchema>,
  now = new Date(),
): Promise<
  | {
      ok: true;
      school: SchoolSummary & { timezone: string };
      offering: { id: string; name: string };
      slots: OpenSlot[];
    }
  | CatalogFailure
> {
  const found = await publicSchoolCatalog(request.school);
  if (!found) return { ok: false, code: "not_found" };
  const { school, catalog } = found;
  const offering = catalog.offerings.find((row) => row.id === request.offeringId && row.active);
  if (!offering) return { ok: false, code: "offering_not_found" };
  if (request.participantAge != null && !isAgeEligible(request.participantAge, offering)) {
    return { ok: false, code: "ineligible" };
  }
  return {
    ok: true,
    school: { ...summary(school), timezone: school.timezone },
    offering: { id: offering.id, name: offering.name },
    slots: listOpenSlots({
      offeringId: offering.id,
      timezone: school.timezone,
      windows: catalog.windows,
      occurrences: catalog.occurrences,
      now,
    }),
  };
}
