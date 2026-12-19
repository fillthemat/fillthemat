import { describe, expect, it } from "vitest";
import {
  assistantContext,
  inactiveOffering,
  kidsOffering,
  toolExecutionOptions,
} from "@/test/assistant-context";
import { requestContact } from "./request-contact";

describe("gather a Lead Request", () => {
  it("returns the participant, offering and stated need for consent without creating a lead", async () => {
    const result = await requestContact(assistantContext()).execute?.(
      {
        participantName: "Ana",
        participantAge: 8,
        offeringId: kidsOffering.id,
        statedNeed: "Please contact me about weekend classes.",
      },
      toolExecutionOptions,
    );

    expect(result).toEqual({
      ok: true,
      participantName: "Ana",
      participantAge: 8,
      offeringId: kidsOffering.id,
      statedNeed: "Please contact me about weekend classes.",
    });
  });

  it.each([
    ["another school's", "99999999-9999-4999-8999-999999999999"],
    ["an inactive", inactiveOffering.id],
  ])("refuses %s trial offering", async (_label, offeringId) => {
    const result = await requestContact(assistantContext()).execute?.(
      { participantName: "Ana", offeringId, statedNeed: "Call me" },
      toolExecutionOptions,
    );

    expect(result).toEqual({ ok: false, reason: "invalid" });
  });
});
