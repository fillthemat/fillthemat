import { type Page, test } from "@playwright/test";

/** Signs in as the seeded owner, or skips the test where local email auth is off. */
export async function signIn(page: Page) {
  // branding.spec.ts runs beside the other files and briefly gives the shared
  // school these logos; no other test should wait on example.com to load a page.
  await page.route("**/e2e-logo-*.svg", (route) => route.abort());
  await page.goto("/sign-in");
  const form = page.locator("form", { hasText: "Local email auth" });
  if ((await form.count()) === 0) {
    test.skip(true, "Local email auth is disabled (NEXT_PUBLIC_DEV_AUTH)");
  }
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);
}
