"use server";

import { z } from "zod";
import type { ScanResult } from "@/lib/website-import/scan";
import { requireSchool } from "@/lib/auth/current-school";
import {
  createFaqAction,
  createOfferingAction,
  createWindowAction,
  updateAgentAction,
  updateBrandingAction,
  updatePricingAction,
  updateProfileAction,
} from "./actions";
import {
  errorState,
  GENERIC_SERVER_ERROR,
  type SettingsFormState,
  successState,
} from "./form-state";
import { nullToEmpty } from "./format";
import { scanWebsite } from "./scan-website";
import { DEFAULT_CLASS_CAPACITY, IMPORT_FIELDS, type ImportFieldKey } from "./website-import";

export async function scanWebsiteAction(url: string): Promise<ScanResult> {
  const { user } = await requireSchool();
  return scanWebsite(url, user.id);
}

const fieldKeys = IMPORT_FIELDS.map((field) => field.key) as [ImportFieldKey, ...ImportFieldKey[]];

const applySchema = z.object({
  fields: z.partialRecord(z.enum(fieldKeys), z.string().max(8000)),
  offerings: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        minimumAge: z.string(),
        maximumAge: z.string(),
        attire: z.string(),
        expectations: z.string(),
        classTimes: z
          .array(
            z.object({
              dayOfWeek: z.number().int(),
              startTime: z.string(),
              durationMinutes: z.number().int(),
            }),
          )
          .max(21),
      }),
    )
    .max(12),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })).max(20),
});

export type ApplyImportInput = z.input<typeof applySchema>;

function pick<T extends string>(fields: Partial<Record<ImportFieldKey, string>>, keys: T[]) {
  return keys.some((key) => (key as string) in fields);
}

/**
 * Saves only what the owner ticked in the review, through the same actions
 * (and validation) as the settings forms. Unticked settings are untouched.
 */
export async function applyWebsiteImportAction(
  input: ApplyImportInput,
): Promise<SettingsFormState & { failures: string[] }> {
  const parsed = applySchema.safeParse(input);
  if (!parsed.success) return { ...errorState("Scan your website again and retry."), failures: [] };
  const { fields, offerings, faqs } = parsed.data;
  const { school } = await requireSchool();
  const failures: string[] = [];
  let saved = 0;

  const record = (label: string, result: SettingsFormState) => {
    if (result.status === "success") {
      saved += 1;
      return true;
    }
    const detail = Object.values(result.fieldErrors)[0] ?? result.message ?? GENERIC_SERVER_ERROR;
    failures.push(`${label}: ${detail}`);
    return false;
  };

  if (
    pick(fields, [
      "name",
      "website",
      "phone",
      "address",
      "city",
      "country",
      "timezone",
      "parkingNotes",
      "accessNotes",
      "trialGuidance",
    ])
  ) {
    record(
      "School details",
      await updateProfileAction({
        name: school.name,
        slug: school.slug,
        timezone: school.timezone,
        notificationEmail: school.notification_email,
        phone: nullToEmpty(school.phone),
        website: nullToEmpty(school.website),
        address: nullToEmpty(school.address),
        city: nullToEmpty(school.city),
        country: school.country,
        parkingNotes: nullToEmpty(school.parking_notes),
        accessNotes: nullToEmpty(school.access_notes),
        trialGuidance: nullToEmpty(school.trial_guidance),
        ...fields,
      }),
    );
  }
  if (fields.pricing != null) {
    record("Pricing", await updatePricingAction({ pricing: fields.pricing }));
  }
  if (fields.welcomeMessage != null) {
    record(
      "Welcome message",
      await updateAgentAction({
        welcomeMessage: fields.welcomeMessage,
        agentInstructions: nullToEmpty(school.agent_instructions),
      }),
    );
  }
  if (pick(fields, ["logoUrl", "primaryColor"])) {
    record(
      "Branding",
      await updateBrandingAction({
        logoUrl: fields.logoUrl ?? nullToEmpty(school.logo_url),
        primaryColor: fields.primaryColor ?? nullToEmpty(school.primary_color),
      }),
    );
  }

  for (const { classTimes, ...offering } of offerings) {
    const created = await createOfferingAction(offering);
    if (!record(`Trial class “${offering.name}”`, created)) continue;
    const trialOfferingId = created.values?.id;
    if (!trialOfferingId) continue;
    for (const time of classTimes) {
      record(
        `Class time for “${offering.name}”`,
        await createWindowAction({
          trialOfferingId,
          dayOfWeek: String(time.dayOfWeek),
          startMinute: time.startTime,
          durationMinutes: String(time.durationMinutes),
          capacity: String(DEFAULT_CLASS_CAPACITY),
          label: "",
        }),
      );
    }
  }

  for (const faq of faqs) {
    record(`Question “${faq.question.slice(0, 60)}”`, await createFaqAction(faq));
  }

  if (failures.length === 0) {
    return {
      ...successState(
        saved === 0
          ? "Nothing was selected, so nothing changed."
          : "Saved. Your agent uses these settings now.",
      ),
      failures,
    };
  }
  return {
    ...errorState(
      saved > 0
        ? "Some suggestions were saved. Fix the rest in their own sections."
        : "Nothing was saved. Fix these in their own sections.",
    ),
    failures,
  };
}
