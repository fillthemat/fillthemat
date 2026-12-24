import { describe, expect, it } from "vitest";
import { analyticsUrl } from "./analytics-url";

describe("analyticsUrl", () => {
  it("drops sign-in codes, booking links and fragments", () => {
    expect(analyticsUrl("https://fillthemat.com/?code=secret&next=/dashboard")).toBe(
      "https://fillthemat.com/",
    );
    expect(
      analyticsUrl("https://fillthemat.com/s/tiger-dojo?class=a&slot=b&link=signed&link=two#book"),
    ).toBe("https://fillthemat.com/s/tiger-dojo");
  });

  it("keeps campaign tags", () => {
    expect(
      analyticsUrl("https://fillthemat.com/?utm_source=instagram&code=secret&utm_campaign=jan"),
    ).toBe("https://fillthemat.com/?utm_source=instagram&utm_campaign=jan");
  });
});
