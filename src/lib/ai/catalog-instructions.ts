import type { AssistantContext } from "./context";
import { trialAvailability } from "./tools/trial-availability";

/**
 * Whether the turn's trial offerings and open trial occurrences go in the
 * instructions. The catalog is already loaded before the model runs, so
 * listing it up front lets most turns answer in one model call instead of
 * spending a model round trip on each lookup tool. Off unless
 * `ASSISTANT_INLINE_CATALOG=true`, so the eval and reply times can be compared
 * before it is turned on.
 */
export function inlineCatalogEnabled(): boolean {
  return process.env.ASSISTANT_INLINE_CATALOG === "true";
}

/** Platform-authored guidance for the inline catalog, part of the provenance hash. */
export const CATALOG_INSTRUCTIONS = `The school's active trial offerings and their currently open trial occurrences for this turn are listed inside <trial_catalog>. Use them directly instead of calling the listing tools; call a listing tool only if the catalog below says it is unavailable. Eligibility is determined only by offering age ranges. Do not override them. Offer only the trial occurrences listed, with their exact date and time. Never invent, round, or "hold" a time. Pass the listed offering id and occurrence id to prepare_booking.`;

function line(name: string, value: string | number | null | undefined): string[] {
  if (value == null) return [];
  const body = String(value).trim();
  return body ? [`  ${name}: ${body}`] : [];
}

function ageRange(minimumAge: number | null, maximumAge: number | null): string | null {
  if (minimumAge == null && maximumAge == null) return null;
  if (maximumAge == null) return `${minimumAge}+`;
  if (minimumAge == null) return `up to ${maximumAge}`;
  return `${minimumAge}-${maximumAge}`;
}

/**
 * The inline catalog: platform guidance, then the offerings and open trial
 * occurrences as delimited tenant data. Computed with the same availability
 * the tools use, so a listed occurrence is one `prepare_booking` accepts.
 */
export function catalogInstructions(ctx: AssistantContext): string {
  const offerings = ctx.catalog.offerings.filter((offering) => offering.active);
  const body =
    offerings.length === 0
      ? "(no active trial offerings)"
      : offerings
          .map((offering) => {
            const occurrences = trialAvailability(ctx, offering.id)?.occurrences ?? [];
            const times =
              occurrences.length === 0
                ? ["  open_trial_occurrences: (none)"]
                : [
                    "  open_trial_occurrences:",
                    ...occurrences.map(
                      (slot) =>
                        `    - id: ${slot.slotId} | ${slot.localDateLabel} ${slot.localTimeLabel} (${slot.timezone}) | ${slot.remaining} left`,
                    ),
                  ];
            return [
              `- offering_id: ${offering.id}`,
              ...line("name", offering.name),
              ...line("ages", ageRange(offering.minimumAge, offering.maximumAge)),
              ...line("description", offering.description),
              ...line("attire", offering.attire),
              ...line("expectations", offering.expectations),
              ...times,
            ].join("\n");
          })
          .join("\n");
  return `${CATALOG_INSTRUCTIONS}\n\n<trial_catalog>\n${body}\n</trial_catalog>`;
}
