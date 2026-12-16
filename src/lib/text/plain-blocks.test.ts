import { describe, expect, it } from "vitest";
import { plainBlocks } from "./plain-blocks";

describe("plainBlocks", () => {
  it("groups bullet lines into lists and other lines into paragraphs", () => {
    expect(
      plainBlocks(
        "Your first class is free.\n\nMonthly memberships\n- Ask at the desk.\n- Students get 15% off.\n\nNo contract.",
      ),
    ).toEqual([
      { kind: "paragraph", text: "Your first class is free." },
      { kind: "paragraph", text: "Monthly memberships" },
      { kind: "list", items: ["Ask at the desk.", "Students get 15% off."] },
      { kind: "paragraph", text: "No contract." },
    ]);
  });

  it("keeps consecutive plain lines in one paragraph", () => {
    expect(plainBlocks("Line one\nLine two")).toEqual([
      { kind: "paragraph", text: "Line one\nLine two" },
    ]);
  });

  it("returns nothing for blank text", () => {
    expect(plainBlocks("  \n\n ")).toEqual([]);
  });
});
