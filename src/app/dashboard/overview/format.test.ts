import { describe, expect, it } from "vitest";
import { formatBookingConversion, formatRate } from "./format";

describe("formatBookingConversion", () => {
  it("is undefined when there are no eligible sessions", () => {
    expect(formatBookingConversion(0, 0)).toEqual({
      value: "—",
      evidence: "No visits to your live page yet",
      defined: false,
    });
    expect(formatBookingConversion(4, 0).value).toBe("—");
  });

  it("shows 0% only when eligible sessions exist and none converted", () => {
    expect(formatBookingConversion(0, 8)).toEqual({
      value: "0%",
      evidence: "0 of 8 visits booked a trial · All time",
      defined: true,
    });
  });

  it("rounds to one decimal and does not clamp above 100%", () => {
    expect(formatBookingConversion(10, 80).value).toBe("12.5%");
    expect(formatBookingConversion(1, 3).value).toBe("33.3%");
    expect(formatBookingConversion(2, 1).value).toBe("200%");
  });
});

describe("formatRate", () => {
  it("is the overview's conversion figure, shared with the weekly report", () => {
    expect(formatRate(3, 42)).toBe("7.1%");
    expect(formatRate(1, 4)).toBe("25%");
    expect(formatRate(3, 42)).toBe(formatBookingConversion(3, 42).value);
  });
});
