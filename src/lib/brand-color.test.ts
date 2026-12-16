import { describe, expect, it } from "vitest";
import { brandStyle, foregroundFor } from "./brand-color";

describe("brandStyle", () => {
  it("maps a school colour onto the accent tokens", () => {
    expect(brandStyle("#1E3A8A")).toEqual({
      "--brand": "#1E3A8A",
      "--brand-soft": "#1E3A8A26",
      "--primary": "#1E3A8A",
      "--primary-foreground": "#ffffff",
      "--ring": "#1E3A8A",
    });
  });

  it("keeps the default accent for a missing or malformed colour", () => {
    expect(brandStyle(null)).toBeUndefined();
    expect(brandStyle("")).toBeUndefined();
    expect(brandStyle("red; background: url(x)")).toBeUndefined();
    expect(brandStyle("#12345")).toBeUndefined();
  });
});

describe("foregroundFor", () => {
  it("puts dark text on light colours and white text on dark ones", () => {
    expect(foregroundFor("#ffc53d")).toBe("#0c0b0d");
    expect(foregroundFor("#ff511c")).toBe("#0c0b0d");
    expect(foregroundFor("#1e3a8a")).toBe("#ffffff");
    expect(foregroundFor("#000000")).toBe("#ffffff");
  });
});
