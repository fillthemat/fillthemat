import { chromium, type Page } from "@playwright/test";
import { authSql, localDatabaseUrl } from "../src/test/integration-env";
import { portFromSiteUrl } from "./local-ports";
import { fail } from "./local-process";

/**
 * Books a trial the way a family does, against the running local app, then
 * cancels it as the owner. Each step is checked in the page and in the
 * database. Screenshots go to `test-results/verify-booking/`.
 */
const SHOTS = "test-results/verify-booking";
const CLASS_NAME = "Gi BJJ - All Levels";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
const run = Date.now();
const email = `verify-${run}@example.com`;
const phone = `+1${String(run).slice(-10)}`;
const participant = `Verify ${run}`;

/** Cloudflare's widget, for machines that can't load it. */
const OFFLINE_WIDGET = `(() => {
  window.turnstile = {
    ready: (done) => done(),
    render: (_, options) => { setTimeout(() => options.callback("offline"), 50); return "offline"; },
    reset() {}, remove() {}, execute() {}, getResponse: () => "offline", isExpired: () => false,
  };
  const onload = new URL(document.currentScript.src).searchParams.get("onload");
  if (onload) window[onload]?.();
})()`;

async function publishSchool(page: Page) {
  await page.goto(`${siteUrl}/sign-in`);
  const form = page.locator("form", { hasText: "Local email auth" });
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);
  const live = page.getByText("Your booking page is live");
  const publish = page.getByRole("button", { name: "Publish", exact: true });
  await live.or(publish).waitFor();
  if (await live.isVisible()) return;
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.waitForURL(/\/s\//);
  await page.goto(`${siteUrl}/dashboard`);
  await publish.click();
  await live.waitFor();
}

async function bookTrial(page: Page) {
  await page.goto(`${siteUrl}/s/openmat`);
  await page.getByRole("button", { name: "Book a trial class" }).first().click();
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await field("Trial class").selectOption({ label: CLASS_NAME });
  await field("Participant name").fill(participant);
  await field("Age in years").fill("30");
  await field("Trial time").selectOption({ index: 1 });
  await field("Adult contact name").fill("Verify Parent");
  await field("Email").fill(email);
  await field("Phone").fill(phone);
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("button", { name: "Confirm trial" }).click();
  const booked = page.getByText("You're booked for");
  const refused = page.getByRole("alert").filter({ hasText: /\w/ });
  await booked.or(refused).first().waitFor();
  await page.screenshot({ path: `${SHOTS}/booked.png` });
  if (!(await booked.isVisible())) {
    throw new Error(`The page refused the booking: ${await refused.first().innerText()}`);
  }
}

async function cancelTrial(page: Page) {
  await page.goto(`${siteUrl}/dashboard/bookings`);
  const row = page.getByRole("row").filter({ hasText: participant });
  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.screenshot({ path: `${SHOTS}/cancel.png` });
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel booking" }).click();
  await row.getByText("Cancelled").waitFor();
}

async function main() {
  if (portFromSiteUrl(siteUrl) === undefined) fail("Not a local app. Run bun run setup first.");
  localDatabaseUrl();
  const sql = authSql();
  const online = await fetch("https://challenges.cloudflare.com/turnstile/v0/api.js").then(
    (response) => response.ok,
    () => false,
  );
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });

  async function savedProblem(status: string, kinds: string[]) {
    const [booking] = await sql`
      select b.id, b.status, o.booked_count from bookings b
      join trial_occurrences o on o.id = b.trial_occurrence_id
      where b.contact_email_snapshot = ${email}`;
    if (booking?.status !== status)
      return `Booking is ${booking?.status ?? "missing"}, not ${status}`;
    const [seats] = await sql`
      select count(*)::int as taken from bookings b join bookings mine on mine.id = ${booking.id}
      where b.trial_occurrence_id = mine.trial_occurrence_id and b.status <> 'cancelled'`;
    if (seats?.taken !== booking.booked_count) return "Seat count doesn't match the bookings";
    const sent = await sql`
      select kind from email_deliveries where booking_id = ${booking.id} and state = 'sent'`;
    const missing = kinds.filter((kind) => !sent.some((row) => row.kind === kind));
    return missing.length > 0 ? `Emails not sent: ${missing.join(", ")}` : null;
  }

  /** Emails go out just after the response, so give them a few seconds. */
  async function expectSaved(status: string, kinds: string[]) {
    let problem = await savedProblem(status, kinds);
    for (let attempt = 0; problem && attempt < 20; attempt++) {
      await Bun.sleep(500);
      problem = await savedProblem(status, kinds);
    }
    if (problem) throw new Error(problem);
    console.log(`ok  booking ${status}, seat count right, sent ${kinds.join(" and ")}`);
  }

  try {
    const owner = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await publishSchool(owner);
    console.log("ok  owner signed in; school page is live");

    const family = await browser.newContext({ viewport: { width: 390, height: 844 } });
    if (!online) {
      console.log("…   Cloudflare is unreachable: CAPTCHA is stubbed, not tested");
      await family.route("https://challenges.cloudflare.com/**", (route) =>
        route.fulfill({ contentType: "text/javascript", body: OFFLINE_WIDGET }),
      );
    }
    await bookTrial(await family.newPage());
    await expectSaved("booked", ["prospect_confirmation", "owner_booking"]);

    await cancelTrial(owner);
    await expectSaved("cancelled", ["booking_cancellation", "owner_cancellation"]);
  } finally {
    await browser.close();
    await sql.end();
  }
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
