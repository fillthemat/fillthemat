import { describe, expect, it } from "vitest";
import { buildDesignPrompt, extractHtml, isPageName } from "./prompt";

describe("buildDesignPrompt", () => {
  it("frames owner pages, embeds the design system and keeps content", () => {
    const prompt = buildDesignPrompt({ page: "bookings", designSystem: "## Tokens\n--card\n" });
    expect(prompt).toContain('Redesign "bookings"');
    expect(prompt).toContain("owner dashboard");
    expect(prompt).toContain("<design_system>\n## Tokens\n--card\n</design_system>");
    expect(prompt).toContain("Do not add features");
    expect(prompt).not.toContain("Owner brief");
  });

  it("frames public pages for prospects and adds the brief", () => {
    const prompt = buildDesignPrompt({
      page: "school-page",
      designSystem: "x",
      brief: "Make the book button obvious",
    });
    expect(prompt).toContain("prospects");
    expect(prompt).toContain("Owner brief: Make the book button obvious");
  });
});

describe("extractHtml", () => {
  const doc = "<!DOCTYPE html>\n<html><body>Hi</body></html>";

  it("returns a bare document", () => {
    expect(extractHtml(doc)).toBe(doc);
  });

  it("unwraps a fenced document with prose around it", () => {
    expect(extractHtml(`Here is the design:\n\`\`\`html\n${doc}\n\`\`\`\nEnjoy.`)).toBe(doc);
  });

  it("drops text after the closing tag", () => {
    expect(extractHtml(`${doc}\nNotes: used the tokens.`)).toBe(doc);
  });

  it("returns null when there is no document", () => {
    expect(extractHtml("Sorry, I can't help with that.")).toBeNull();
  });
});

describe("isPageName", () => {
  it("accepts ui:review names and refuses paths", () => {
    expect(isPageName("settings-schedule")).toBe(true);
    expect(isPageName("../secrets")).toBe(false);
    expect(isPageName("")).toBe(false);
  });
});
