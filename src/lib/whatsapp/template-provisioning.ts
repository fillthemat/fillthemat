import "server-only";
import { z } from "zod";
import type { Fetcher } from "@/lib/fetcher";
import { whatsappApiVersion, whatsappGraphBase } from "./config";
import { WHATSAPP_UTILITY_TEMPLATES } from "./templates";

const graphError = z.object({
  error: z.object({ code: z.number().optional(), error_subcode: z.number().optional() }),
});
// Meta's subcode for "a template with this name and language already exists".
const TEMPLATE_EXISTS_SUBCODE = 2388024;

export type TemplateProvisionResult = {
  name: string;
  ok: boolean;
  code?: number;
  subcode?: number;
};

/**
 * Creates fillthemat's utility templates on a school's WhatsApp Business Account.
 * Best effort: a template that already exists counts as success, and failures
 * are returned for logging rather than undoing a live connection.
 */
export async function provisionUtilityTemplates(
  wabaId: string,
  token: string,
  fetcher: Fetcher = (...args) => fetch(...args),
): Promise<TemplateProvisionResult[]> {
  const url = `${whatsappGraphBase()}/${whatsappApiVersion()}/${wabaId}/message_templates`;
  return Promise.all(
    Object.values(WHATSAPP_UTILITY_TEMPLATES).map(async (template) => {
      try {
        const response = await fetcher(url, {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify({
            name: template.name,
            language: template.language,
            category: "UTILITY",
            components: [
              { type: "BODY", text: template.body, example: { body_text: [template.example] } },
            ],
          }),
          signal: AbortSignal.timeout(10_000),
        });
        const json: unknown = await response.json();
        const error = graphError.safeParse(json);
        if (response.ok && !error.success) return { name: template.name, ok: true };
        const code = error.success ? error.data.error.code : undefined;
        const subcode = error.success ? error.data.error.error_subcode : undefined;
        return { name: template.name, ok: subcode === TEMPLATE_EXISTS_SUBCODE, code, subcode };
      } catch {
        return { name: template.name, ok: false };
      }
    }),
  );
}
