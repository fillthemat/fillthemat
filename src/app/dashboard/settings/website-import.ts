import type { SiteDraft } from "@/lib/website-import/draft";
import { LIMITS } from "./limits";

/** Single-value settings a website can suggest, keyed by their settings form names. */
export const IMPORT_FIELDS = [
  { key: "name", label: "School name", group: "profile", max: LIMITS.schoolName },
  { key: "website", label: "Website", group: "profile", max: LIMITS.website },
  { key: "phone", label: "Phone number", group: "profile", max: LIMITS.phone },
  { key: "address", label: "Street address", group: "profile", max: LIMITS.address },
  { key: "city", label: "City", group: "profile", max: LIMITS.city },
  { key: "country", label: "Country code", group: "profile", max: 2 },
  { key: "timezone", label: "Time zone", group: "profile", max: 64 },
  { key: "parkingNotes", label: "Parking", group: "profile", max: LIMITS.parkingNotes },
  { key: "accessNotes", label: "Finding the entrance", group: "profile", max: LIMITS.accessNotes },
  {
    key: "trialGuidance",
    label: "What to do on arrival",
    group: "profile",
    max: LIMITS.trialGuidance,
  },
  { key: "pricing", label: "Pricing", group: "pricing", max: LIMITS.pricing },
  { key: "welcomeMessage", label: "Welcome message", group: "agent", max: LIMITS.welcomeMessage },
  { key: "logoUrl", label: "Logo", group: "branding", max: LIMITS.logoUrl },
  { key: "primaryColor", label: "Brand color", group: "branding", max: 7 },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];
export type ImportFieldGroup = (typeof IMPORT_FIELDS)[number]["group"];

/** Long values get a text area in the review. */
export const MULTILINE_FIELDS: ReadonlySet<ImportFieldKey> = new Set([
  "parkingNotes",
  "accessNotes",
  "trialGuidance",
  "pricing",
  "welcomeMessage",
]);

export type CurrentSettings = Record<ImportFieldKey, string> & {
  /** Slug and time zone lock once a school is published. */
  published: boolean;
  offeringNames: string[];
  faqQuestions: string[];
};

export type ReviewField = {
  key: ImportFieldKey;
  label: string;
  current: string;
  suggested: string;
  /** Pre-ticked only when it fills an empty setting; replacements need a deliberate tick. */
  selected: boolean;
};

export type ReviewClassTime = { dayOfWeek: number; startTime: string; durationMinutes: number };

export type ReviewOffering = {
  name: string;
  description: string;
  minimumAge: string;
  maximumAge: string;
  attire: string;
  expectations: string;
  classTimes: ReviewClassTime[];
  selected: boolean;
};

export type ReviewFaq = { question: string; answer: string; selected: boolean };

export type ImportReview = {
  url: string;
  fields: ReviewField[];
  offerings: ReviewOffering[];
  faqs: ReviewFaq[];
  /** Suggestions left out because the school already has them. */
  skipped: { offerings: number; faqs: number };
};

/** Onboarding leaves its scan in session storage so the owner does not wait for a second read. */
export const ONBOARDING_DRAFT_KEY = "fillthemat:website-import";

export const DEFAULT_CLASS_MINUTES = 60;
export const DEFAULT_CLASS_CAPACITY = 8;

function clip(value: string | null | undefined, max: number): string {
  return (value ?? "").trim().slice(0, max).trim();
}

function key(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Hides suggestions that differ only in punctuation, case or phone formatting. */
function sameValue(field: ImportFieldKey, a: string, b: string): boolean {
  if (field === "phone") {
    const digits = (value: string) => value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    return digits(a) === digits(b);
  }
  if (field === "website") {
    const site = (value: string) =>
      value
        .toLowerCase()
        .replace(/^https?:\/\/(www\.)?/, "")
        .replace(/\/+$/, "");
    return site(a) === site(b);
  }
  return key(a) === key(b);
}

function suggestedValue(field: ImportFieldKey, draft: SiteDraft, url: string): string | null {
  if (field === "website") return url;
  return draft[field];
}

/**
 * Compares what the website suggested with the school's current settings.
 * Values that already match are left out, so the owner reviews only changes.
 */
export function buildImportReview(
  draft: SiteDraft,
  url: string,
  current: CurrentSettings,
): ImportReview {
  const fields: ReviewField[] = [];
  for (const field of IMPORT_FIELDS) {
    if (field.key === "timezone" && current.published) continue;
    const suggested = clip(suggestedValue(field.key, draft, url), field.max);
    const existing = current[field.key].trim();
    if (!suggested || sameValue(field.key, suggested, existing)) continue;
    fields.push({
      key: field.key,
      label: field.label,
      current: existing,
      suggested,
      // New schools start as "US" without the owner choosing it.
      selected: existing === "" || (field.key === "country" && existing === "US"),
    });
  }

  const offeringNames = new Set(current.offeringNames.map(key));
  const offerings: ReviewOffering[] = [];
  for (const offering of draft.offerings) {
    if (offeringNames.has(key(offering.name))) continue;
    offerings.push({
      name: clip(offering.name, LIMITS.offeringName),
      description: clip(offering.description, LIMITS.offeringDescription),
      minimumAge: offering.minimumAge == null ? "" : String(offering.minimumAge),
      maximumAge: offering.maximumAge == null ? "" : String(offering.maximumAge),
      attire: clip(offering.attire, LIMITS.offeringAttire),
      expectations: clip(offering.expectations, LIMITS.offeringExpectations),
      classTimes: offering.classTimes.map((time) => ({
        dayOfWeek: time.dayOfWeek,
        startTime: time.startTime,
        durationMinutes: time.durationMinutes ?? DEFAULT_CLASS_MINUTES,
      })),
      selected: true,
    });
  }

  const faqQuestions = new Set(current.faqQuestions.map(key));
  const room = Math.max(0, LIMITS.faqCount - current.faqQuestions.length);
  const newFaqs = draft.faqs.filter((faq) => !faqQuestions.has(key(faq.question)));
  const faqs: ReviewFaq[] = newFaqs.map((faq, index) => ({
    question: clip(faq.question, LIMITS.faqQuestion),
    answer: clip(faq.answer, LIMITS.faqAnswer),
    selected: index < room,
  }));

  return {
    url,
    fields,
    offerings,
    faqs,
    skipped: {
      offerings: draft.offerings.length - offerings.length,
      faqs: draft.faqs.length - newFaqs.length,
    },
  };
}
