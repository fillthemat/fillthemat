import { describe, expect, it } from "vitest";
import { WHATSAPP_INTERACTIVE_BODY_CHAR_LIMIT } from "./client";
import { leadConsentBody } from "./lead-consent-text";

const question =
  "Can I share your name, WhatsApp number and request with Open Mat so they can contact you?";

describe("leadConsentBody", () => {
  it("always ends with the platform's consent question", () => {
    expect(leadConsentBody("Sure, the school can help with that.", "Open Mat")).toBe(
      `Sure, the school can help with that.\n\n${question}`,
    );
    expect(leadConsentBody("  ", "Open Mat")).toBe(question);
  });

  it("shortens a long model reply so the question still fits", () => {
    const body = leadConsentBody("x".repeat(5000), "Open Mat");
    expect(body.length).toBeLessThanOrEqual(WHATSAPP_INTERACTIVE_BODY_CHAR_LIMIT);
    expect(body.endsWith(question)).toBe(true);
    expect(body).toContain("…");
  });
});
