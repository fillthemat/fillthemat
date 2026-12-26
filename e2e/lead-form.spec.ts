import { expect, test } from "@playwright/test";

/** Stands in for Cloudflare's widget: each render or reset issues a new token. */
const TURNSTILE_STUB = `
  let issued = 0;
  const widgets = new Map();
  const issue = (id) => setTimeout(() => widgets.get(id)?.callback?.("token-" + ++issued), 0);
  window.turnstile = {
    render(_element, options) { const id = "w" + widgets.size; widgets.set(id, options); issue(id); return id; },
    reset(id) { issue(id ?? [...widgets.keys()].at(-1)); },
    remove(id) { widgets.delete(id); },
    getResponse() {}, execute() {}, isExpired() { return false; }, ready(run) { run(); },
  };
`;

test("a refused contact request says why, retries with a new token and sends once", async ({
  page,
}) => {
  await page.goto("/sign-in");
  const form = page.locator("form", { hasText: "Local email auth" });
  test.skip((await form.count()) === 0, "Local email auth is disabled");
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);

  await page.route("https://challenges.cloudflare.com/turnstile/**", (route) => {
    const onload = new URL(route.request().url()).searchParams.get("onload");
    return route.fulfill({
      contentType: "text/javascript",
      body: `${TURNSTILE_STUB}${onload ? `window[${JSON.stringify(onload)}]?.();` : ""}`,
    });
  });
  await page.route("**/api/slots?**", (route) =>
    route.fulfill({ json: { slots: [], noMatch: true } }),
  );
  const tokens: string[] = [];
  await page.route("**/api/leads", async (route) => {
    tokens.push(route.request().postDataJSON().turnstileToken);
    if (tokens.length === 1) {
      await route.fulfill({ status: 403, json: { error: "verification_failed" } });
      return;
    }
    await route.fulfill({ json: { ok: true } });
  });

  await page.goto("/s/openmat?preview=1");
  await page.getByRole("button", { name: "Book a trial class" }).click();
  await page.getByRole("combobox", { name: "Trial class" }).selectOption({ label: "Boxing" });
  await page.getByLabel("Age in years").fill("20");
  const leadForm = page.locator("form", { hasText: "No matching trial time is open." });
  await leadForm.getByLabel("Name", { exact: true }).fill("Pat");
  await leadForm.getByLabel("Email").fill("pat@local.test");
  await leadForm.getByLabel("Phone").fill("555-0107");
  const send = leadForm.getByRole("button", { name: "Contact me" });
  await send.click();

  await expect(leadForm.getByRole("alert")).toHaveText(
    "Please complete the security check again, then retry.",
  );
  await send.click();
  await expect(page.getByText("Thanks. The school will follow up.")).toBeVisible();
  await expect(leadForm).toHaveCount(0);
  expect(tokens).toHaveLength(2);
  expect(tokens[1]).not.toBe(tokens[0]);
});
