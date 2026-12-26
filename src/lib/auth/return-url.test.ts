import { expect, it } from "vitest";
import { returnUrl } from "./return-url";

const origin = "https://fillthemat.com";

it.each([
  ["/dashboard", "/dashboard"],
  ["/dashboard/bookings?filter=past#top", "/dashboard/bookings?filter=past#top"],
])("keeps %s", (next, expected) => {
  expect(returnUrl(next, origin).href).toBe(`${origin}${expected}`);
});

it.each([
  null,
  "",
  "dashboard",
  "https://other.example/",
  "//other.example",
  "/\\other.example",
  "/\t/other.example",
])("sends %j to the home page", (next) => {
  expect(returnUrl(next, origin).href).toBe(`${origin}/`);
});

it("never leaves the site through a path that starts with two slashes", () => {
  expect(returnUrl("/.//other.example", origin).origin).toBe(origin);
});
