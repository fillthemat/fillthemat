/**
 * Fillthemat-owned shared WhatsApp utility templates (decision G).
 *
 * Templates live on each school's WhatsApp Business Account, so signup creates
 * them there (`template-provisioning.ts`). `body` is the exact copy submitted to
 * Meta; `example` values are required by Meta's template review.
 */

export type WhatsAppUtilityTemplateName =
  "booking_confirmation" | "booking_reminder" | "lead_confirmation";

export const WHATSAPP_TEMPLATE_LANGUAGE = "en_US";

export const WHATSAPP_UTILITY_TEMPLATES: Record<
  WhatsAppUtilityTemplateName,
  { name: string; language: string; paramLabels: string[]; body: string; example: string[] }
> = {
  booking_confirmation: {
    name: "booking_confirmation",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    paramLabels: ["school", "participant", "offering", "when"],
    body: "Your trial class at {{1}} is confirmed. Participant: {{2}}. Class: {{3}}. When: {{4}}. Reply to this message if you need to change anything.",
    example: ["OpenMat MMA", "Alex", "Beginner BJJ", "Tuesday, Jan 6 at 6:00 PM"],
  },
  booking_reminder: {
    name: "booking_reminder",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    paramLabels: ["school", "participant", "when"],
    body: "Reminder from {{1}}: {{2}} has a trial class on {{3}}. Reply to this message if you need to change anything.",
    example: ["OpenMat MMA", "Alex", "Tuesday, Jan 6 at 6:00 PM"],
  },
  lead_confirmation: {
    name: "lead_confirmation",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    paramLabels: ["school"],
    body: "Thanks for reaching out to {{1}}. The team will contact you soon to find a trial class time that works for you.",
    example: ["OpenMat MMA"],
  },
};

export function isWhatsAppUtilityTemplate(
  name: string | null | undefined,
): name is WhatsAppUtilityTemplateName {
  return name != null && name in WHATSAPP_UTILITY_TEMPLATES;
}

/**
 * Local/log rendering of a template body, so the no-op transport shows the
 * would-be message in local dev.
 */
export function renderWhatsAppTemplateBody(
  name: WhatsAppUtilityTemplateName,
  params: unknown[],
): string {
  return WHATSAPP_UTILITY_TEMPLATES[name].body.replace(/\{\{(\d+)\}\}/g, (_, index: string) => {
    const value = params[Number(index) - 1];
    return value == null ? "" : String(value);
  });
}

/** Graph template components for a registry template's params. */
export function whatsappTemplateComponents(params: unknown[]) {
  return [
    {
      type: "body",
      parameters: params.map((value) => ({
        type: "text",
        text: value == null ? "" : String(value),
      })),
    },
  ];
}
