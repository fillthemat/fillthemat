import { MockLanguageModelV4 } from "ai/test";
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adultOffering,
  assistantContext,
  fullSlotId,
  inactiveOffering,
  kidsOffering,
  openSlotId,
} from "@/test/assistant-context";
import { completedReply } from "./assistant";
import { CATALOG_INSTRUCTIONS, catalogInstructions } from "./catalog-instructions";
import { platformInstructionsHash } from "./provenance";
import { assistantTools } from "./tools";

function textModel(text: string) {
  return new MockLanguageModelV4({
    doGenerate: [
      {
        content: [{ type: "text", text }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 1, text: 1, reasoning: undefined },
        },
        warnings: [],
      },
    ],
  });
}

function systemPrompt(model: MockLanguageModelV4) {
  const first = model.doGenerateCalls[0]?.prompt[0];
  return first?.role === "system" ? first.content : "";
}

const messages = [
  { id: "m1", role: "user" as const, parts: [{ type: "text" as const, text: "Kids classes?" }] },
];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the inline trial catalog", () => {
  it("lists active offerings with only the occurrences prepare_booking accepts, as delimited data", () => {
    const text = catalogInstructions(assistantContext());

    expect(text.startsWith(CATALOG_INSTRUCTIONS)).toBe(true);
    expect(text).toContain(`<trial_catalog>
- offering_id: ${kidsOffering.id}
  name: Kids BJJ
  ages: 5-12
  description: A first class for children.
  attire: Sportswear
  expectations: Arrive early
  open_trial_occurrences:
    - id: ${openSlotId} |`);
    expect(text).toContain("| 5 left");
    expect(text).toContain(`- offering_id: ${adultOffering.id}`);
    expect(text).toContain("ages: 16+");
    expect(text).toMatch(/ages: 16\+[\s\S]*open_trial_occurrences: \(none\)/);
    expect(text).not.toContain(fullSlotId);
    expect(text).not.toContain(inactiveOffering.id);
    expect(text.trimEnd().endsWith("</trial_catalog>")).toBe(true);
  });

  it("says when there are no active offerings", () => {
    const ctx = assistantContext();
    expect(catalogInstructions({ ...ctx, catalog: { ...ctx.catalog, offerings: [] } })).toContain(
      "<trial_catalog>\n(no active trial offerings)\n</trial_catalog>",
    );
  });

  it("is left out of the prompt unless ASSISTANT_INLINE_CATALOG is true", async () => {
    const model = textModel("Hi!");
    await completedReply({ ...assistantContext(), messages, model });
    expect(systemPrompt(model)).not.toContain("<trial_catalog>");
  });

  it("comes after the school's details when ASSISTANT_INLINE_CATALOG is true", async () => {
    vi.stubEnv("ASSISTANT_INLINE_CATALOG", "true");
    const model = textModel("Hi!");
    const ctx = assistantContext();
    await completedReply({ ...ctx, school: { ...ctx.school, id: randomUUID() }, messages, model });
    const prompt = systemPrompt(model);
    expect(prompt.indexOf("</owner_instructions>")).toBeLessThan(
      prompt.indexOf(CATALOG_INSTRUCTIONS),
    );
    expect(prompt).toContain(openSlotId);
  });

  it("changes the platform instructions hash only when on", async () => {
    const tools = assistantTools(assistantContext());
    const off = await platformInstructionsHash(tools);
    expect(await platformInstructionsHash(tools, { inlineCatalog: false })).toBe(off);
    expect(await platformInstructionsHash(tools, { inlineCatalog: true })).not.toBe(off);
  });
});
