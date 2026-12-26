import { expect, test } from "@playwright/test";

function slot(slotId: string, localTimeLabel: string) {
  return { slotId, localDateLabel: "Monday, January 4", localTimeLabel, remaining: 5 };
}

// Exercise the browser's HTTP boundary; which times are open is covered by the
// schedule tests.
test.beforeEach(async ({ page }) => {
  await page.goto("/sign-in");
  const form = page.locator("form", { hasText: "Local email auth" });
  test.skip((await form.count()) === 0, "Local email auth is disabled");
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);
});

test("a failed class times request can be retried and never says nothing is open", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/slots?**", (route) => {
    requests += 1;
    return requests === 1
      ? route.fulfill({ status: 500, body: "" })
      : route.fulfill({ json: { slots: [slot("open", "6:00 PM")], noMatch: false } });
  });
  await page.goto("/s/openmat?preview=1");
  await page.getByRole("button", { name: "Book a trial class" }).click();
  await page.getByRole("combobox", { name: "Trial class" }).selectOption({ label: "Boxing" });
  await page.getByLabel("Age in years").fill("20");

  await expect(page.getByText("We couldn’t load class times.")).toBeVisible();
  await expect(page.getByText("No matching trial time is open.")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("combobox", { name: "Trial time" })).toBeVisible();
  await expect(page.getByText("We couldn’t load class times.")).toHaveCount(0);
});

test("a late answer for an earlier age does not replace the current times", async ({ page }) => {
  const release = Promise.withResolvers<void>();
  const answered = Promise.withResolvers<void>();
  await page.route("**/api/slots?**", async (route) => {
    if (new URL(route.request().url()).searchParams.get("age") !== "1") {
      await route.fulfill({ json: { slots: [slot("open", "6:00 PM")], noMatch: false } });
      return;
    }
    await release.promise;
    // The browser may already have dropped this request.
    await route.fulfill({ json: { slots: [], noMatch: true } }).catch(() => {});
    answered.resolve();
  });
  await page.goto("/s/openmat?preview=1");
  await page.getByRole("button", { name: "Book a trial class" }).click();
  await page.getByRole("combobox", { name: "Trial class" }).selectOption({ label: "Youth BJJ" });
  await page.getByLabel("Age in years").pressSequentially("12");

  await expect(page.getByRole("combobox", { name: "Trial time" })).toBeVisible();
  release.resolve();
  await answered.promise;
  // Give a wrongly accepted answer time to reach the page.
  await page.waitForTimeout(500);
  await expect(page.getByRole("combobox", { name: "Trial time" })).toBeVisible();
  await expect(page.getByText("No matching trial time is open.")).toHaveCount(0);
});

test("changing the class asks for a new time before review", async ({ page }) => {
  await page.route("**/api/slots?**", (route) => {
    const offeringId = new URL(route.request().url()).searchParams.get("offeringId");
    return route.fulfill({
      json: { slots: [slot(`time-for-${offeringId}`, "6:00 PM")], noMatch: false },
    });
  });
  await page.goto("/s/openmat?preview=1");
  await page.getByRole("button", { name: "Book a trial class" }).click();
  const trialClass = page.getByRole("combobox", { name: "Trial class" });
  const trialTime = page.getByRole("combobox", { name: "Trial time" });
  const review = page.getByRole("button", { name: "Review booking" });
  await trialClass.selectOption({ label: "Boxing" });
  await page.getByLabel("Participant name").fill("Sam");
  await page.getByLabel("Age in years").fill("20");
  await trialTime.selectOption({ index: 1 });
  await expect(review).toBeEnabled();

  await trialClass.selectOption({ label: "Wrestling" });
  await expect(trialTime).toHaveValue("");
  await expect(review).toBeDisabled();
  await trialTime.selectOption({ index: 1 });
  await review.click();
  await expect(page.getByText("Monday, January 4 at 6:00 PM")).toBeVisible();
});
