import { z } from "zod";
import { isValidTimezone } from "@/lib/timezones";
import type { ParsedPage } from "./html";

const text = z.string().nullable();

const classTimeSchema = z.object({
  dayOfWeek: z.number().int().describe("0 = Sunday, 1 = Monday, … 6 = Saturday"),
  startTime: z.string().describe("24-hour local start time, HH:MM"),
  durationMinutes: z.number().int().nullable().describe("Class length in minutes, if stated"),
});

const offeringSchema = z.object({
  name: z.string().describe("Program or class name as the school writes it, e.g. Little Tigers"),
  description: text.describe("One or two sentences about who the class is for"),
  minimumAge: z.number().int().nullable(),
  maximumAge: z.number().int().nullable(),
  attire: text.describe("What to wear to a first class, only if the site says"),
  expectations: text.describe("What happens in a first or trial class, only if the site says"),
  classTimes: z.array(classTimeSchema).describe("Weekly recurring times this class runs"),
});

/**
 * Everything the site suggested. Every field is optional: `null` or an empty
 * list means the site did not say, never "clear this setting".
 */
export const siteDraftSchema = z.object({
  name: text.describe("The school's name"),
  phone: text,
  address: text.describe("Street address without the city, e.g. 120 Main Street, Suite 3"),
  city: text,
  country: text.describe("Two-letter ISO country code, e.g. US"),
  timezone: text.describe("IANA time zone for the school's address, e.g. America/Chicago"),
  parkingNotes: text,
  accessNotes: text.describe("How to find the entrance"),
  trialGuidance: text.describe("What a new student should do on arrival for a first class"),
  pricing: text.describe(
    "Prices and conditions as short plain-text lines, e.g. 'Kids program: $120 per month'. Only prices the site states.",
  ),
  welcomeMessage: text.describe(
    "A short, friendly greeting for the school's booking chat, in the school's voice, under 300 characters",
  ),
  logoUrl: text,
  primaryColor: text.describe("Main brand color as #RRGGBB"),
  offerings: z.array(offeringSchema).describe("Programs or classes a newcomer could try"),
  faqs: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .describe("Questions and answers the site states, such as an FAQ page"),
});

export type SiteDraft = z.infer<typeof siteDraftSchema>;
export type DraftOffering = SiteDraft["offerings"][number];

export const EMPTY_DRAFT: SiteDraft = {
  name: null,
  phone: null,
  address: null,
  city: null,
  country: null,
  timezone: null,
  parkingNotes: null,
  accessNotes: null,
  trialGuidance: null,
  pricing: null,
  welcomeMessage: null,
  logoUrl: null,
  primaryColor: null,
  offerings: [],
  faqs: [],
};

const SCALAR_KEYS = Object.keys(EMPTY_DRAFT).filter(
  (key) => key !== "offerings" && key !== "faqs",
) as Exclude<keyof SiteDraft, "offerings" | "faqs">[];

const BUSINESS_TYPE =
  /LocalBusiness|SportsActivityLocation|ExerciseGym|SportsClub|HealthClub|Organization|School|EducationalOrganization/i;

type JsonObject = Record<string, unknown>;

function objects(value: unknown): JsonObject[] {
  if (Array.isArray(value)) return value.flatMap(objects);
  if (value && typeof value === "object") {
    const object = value as JsonObject;
    return [object, ...objects(object["@graph"])];
  }
  return [];
}

function stringOf(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) return stringOf(value[0]);
  if (value && typeof value === "object") {
    const object = value as JsonObject;
    return stringOf(object.url ?? object.name ?? object["@id"]);
  }
  return null;
}

/**
 * Facts the site states in machine-readable form: schema.org JSON-LD,
 * `og:` tags, `theme-color` and logo images. No model call.
 */
export function structuredDraft(pages: ParsedPage[]): SiteDraft {
  const draft: SiteDraft = { ...EMPTY_DRAFT, offerings: [], faqs: [] };
  const home = pages[0];
  const business = pages
    .flatMap((page) => objects(page.jsonLd))
    .find((object) => BUSINESS_TYPE.test(String(object["@type"] ?? "")));

  if (business) {
    draft.name = stringOf(business.name);
    draft.phone = stringOf(business.telephone);
    // `image` is usually a photo, so only `logo` counts.
    draft.logoUrl = stringOf(business.logo);
    const address = business.address;
    if (address && typeof address === "object" && !Array.isArray(address)) {
      const parts = address as JsonObject;
      draft.address = stringOf(parts.streetAddress);
      draft.city = stringOf(parts.addressLocality);
      draft.country = stringOf(parts.addressCountry);
    } else {
      draft.address = stringOf(address);
    }
  }

  for (const faq of pages.flatMap((page) => objects(page.jsonLd))) {
    if (!/Question/.test(String(faq["@type"] ?? ""))) continue;
    const question = stringOf(faq.name);
    const answer = stringOf((faq.acceptedAnswer as JsonObject | undefined)?.text);
    if (question && answer) draft.faqs.push({ question, answer });
  }

  if (home) {
    draft.name ??= home.meta["og:site_name"] ?? null;
    draft.primaryColor = brandColor(home.meta["theme-color"]);
    draft.logoUrl ??= home.logoCandidates[0] ?? null;
    draft.phone ??= home.phones[0] ?? null;
  }
  draft.name = draft.name ? brandName(draft.name) : null;
  return sanitizeDraft(draft);
}

/** "Tribu — Jiu Jitsu Retreats in the DR | Tribu" -> "Tribu". */
export function brandName(value: string): string {
  return value.split(/\s+[|—–:-]\s+/)[0]?.trim() || value;
}

/** A `theme-color` that is plain white or black is a layout choice, not a brand colour. */
function brandColor(value: string | undefined): string | null {
  const hex = /^#?([0-9a-f]{6})$/i.exec(value?.trim() ?? "")?.[1];
  if (!hex) return null;
  const channels = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  if (channels.every((c) => c >= 0xf0) || channels.every((c) => c <= 0x18)) return null;
  return `#${hex}`;
}

/** Fills gaps in `primary` from `fallback`; lists from both, deduplicated. */
export function mergeDrafts(primary: SiteDraft, fallback: SiteDraft): SiteDraft {
  const merged: SiteDraft = { ...primary };
  for (const key of SCALAR_KEYS) merged[key] = primary[key] ?? fallback[key];
  merged.offerings = [...primary.offerings, ...fallback.offerings];
  merged.faqs = [...primary.faqs, ...fallback.faqs];
  return sanitizeDraft(merged);
}

function clean(value: string | null | undefined, max = 4000): string | null {
  const trimmed = value?.replace(/[ \t]+/g, " ").trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function age(value: number | null): number | null {
  return value != null && Number.isInteger(value) && value >= 0 && value <= 99 ? value : null;
}

function startTime(value: string): string | null {
  // The model is asked for 24-hour times but can copy "5:00 PM" from the page.
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(?:([ap])\.?m\b\.?)?/i.exec(value.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "p" && hour < 12) hour += 12;
  if (meridiem === "a" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function key(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Drops anything malformed so the review only offers values that can be saved. */
export function sanitizeDraft(draft: SiteDraft): SiteDraft {
  const country = clean(draft.country)?.toUpperCase() ?? null;
  const timezone = clean(draft.timezone);
  const color = clean(draft.primaryColor);
  const logo = clean(draft.logoUrl, 2048);

  const offerings = new Map<string, DraftOffering>();
  for (const offering of draft.offerings) {
    const name = clean(offering.name, 80);
    if (!name || offerings.has(key(name))) continue;
    let minimumAge = age(offering.minimumAge);
    let maximumAge = age(offering.maximumAge);
    if (minimumAge != null && maximumAge != null && minimumAge > maximumAge) {
      [minimumAge, maximumAge] = [maximumAge, minimumAge];
    }
    const times = new Map<string, DraftOffering["classTimes"][number]>();
    for (const time of offering.classTimes) {
      const start = startTime(time.startTime);
      if (!start || !Number.isInteger(time.dayOfWeek) || time.dayOfWeek < 0 || time.dayOfWeek > 6)
        continue;
      const duration = time.durationMinutes;
      times.set(`${time.dayOfWeek}@${start}`, {
        dayOfWeek: time.dayOfWeek,
        startTime: start,
        durationMinutes: duration != null && duration >= 15 && duration <= 480 ? duration : null,
      });
    }
    offerings.set(key(name), {
      name,
      description: clean(offering.description),
      minimumAge,
      maximumAge,
      attire: clean(offering.attire),
      expectations: clean(offering.expectations),
      classTimes: [...times.values()].slice(0, 21),
    });
  }

  const faqs = new Map<string, SiteDraft["faqs"][number]>();
  for (const faq of draft.faqs) {
    const question = clean(faq.question);
    const answer = clean(faq.answer);
    if (question && answer && !faqs.has(key(question)))
      faqs.set(key(question), { question, answer });
  }

  return {
    name: clean(draft.name, 200),
    phone: clean(draft.phone, 64),
    // Sites often break an address over lines; the setting is one line.
    address: clean(draft.address?.replace(/\s*\n\s*/g, ", ")),
    city: clean(draft.city, 200),
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    timezone: timezone && isValidTimezone(timezone) ? timezone : null,
    parkingNotes: clean(draft.parkingNotes),
    accessNotes: clean(draft.accessNotes),
    trialGuidance: clean(draft.trialGuidance),
    pricing: clean(draft.pricing?.replace(/\n{3,}/g, "\n\n"), 8000),
    welcomeMessage: clean(draft.welcomeMessage),
    logoUrl: logo?.startsWith("https://") ? logo : null,
    primaryColor: color && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null,
    offerings: [...offerings.values()].slice(0, 12),
    faqs: [...faqs.values()].slice(0, 20),
  };
}
