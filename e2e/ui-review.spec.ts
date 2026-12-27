import { expect, type Page, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { SECTION_IDS, sectionHref } from "../src/app/dashboard/settings/sections";

/**
 * Renders every page at phone and desktop widths so a UI change is judged by
 * what owners and prospects see, not by its code. Each run writes full-page
 * screenshots to `test-results/ui-review/` (and the HTML report) and fails on
 * layout faults a screenshot hides on one viewport: horizontal overflow and
 * controls shorter than the design system's 44px mobile tap height.
 *
 * Run with `bun run ui:review`, then open the screenshots. See
 * `docs/dashboard-design-system.md` ("Review the rendered page").
 */

// These tests only read, so they can share the workers.
test.describe.configure({ mode: "parallel" });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

const PUBLIC_PAGES = [
  { name: "home", path: "/" },
  { name: "sign-in", path: "/sign-in" },
  { name: "privacy", path: "/privacy" },
  { name: "terms", path: "/terms" },
  { name: "data-deletion", path: "/data-deletion" },
] as const;

const OWNER_PAGES = [
  { name: "overview", path: "/dashboard" },
  { name: "bookings", path: "/dashboard/bookings" },
  { name: "leads", path: "/dashboard/leads" },
  { name: "conversations", path: "/dashboard/conversations" },
  // The seeded school is unpublished; owners see its public page in preview.
  { name: "school-page", path: "/s/openmat?preview=1" },
  ...SECTION_IDS.map((id) => ({ name: `settings-${id}`, path: sectionHref(id) })),
] as const;

/** Design system: "Controls 44px tall on small screens". */
const MOBILE_TAP_HEIGHT = 44;

type LayoutFaults = { overflow: string[]; shortControls: string[] };

async function signIn(page: Page) {
  await page.goto("/sign-in");
  const form = page.locator("form", { hasText: "Local email auth" });
  if ((await form.count()) === 0) {
    test.skip(true, "Local email auth is disabled (NEXT_PUBLIC_DEV_AUTH)");
  }
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/);
}

function layoutFaults(page: Page, checkTapHeight: boolean): Promise<LayoutFaults> {
  return page.evaluate(
    ({ checkTapHeight, minHeight }) => {
      const viewport = document.documentElement.clientWidth;
      const describe = (el: Element) => {
        const label =
          el.getAttribute("aria-label") ??
          el.getAttribute("name") ??
          el.textContent?.trim().replace(/\s+/g, " ").slice(0, 40) ??
          "";
        return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${label}"`;
      };
      const visible = (el: Element) => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return (
          style.visibility !== "hidden" &&
          style.display !== "none" &&
          box.width > 0 &&
          box.height > 0
        );
      };
      // A scroll container (e.g. a wide table) clips on purpose; skip what it holds.
      const insideScroller = (el: Element) => {
        for (
          let node = el.parentElement;
          node && node !== document.body;
          node = node.parentElement
        ) {
          const { overflowX } = getComputedStyle(node);
          if (overflowX === "auto" || overflowX === "scroll" || overflowX === "hidden") return true;
        }
        return false;
      };

      const overflow: string[] = [];
      if (document.documentElement.scrollWidth > viewport) {
        overflow.push(`page is ${document.documentElement.scrollWidth}px wide in ${viewport}px`);
        for (const el of document.body.querySelectorAll("*")) {
          const box = el.getBoundingClientRect();
          if (box.right > viewport + 1 && visible(el) && !insideScroller(el)) {
            // Report the outermost offender only; its children follow it out.
            const parent = el.parentElement?.getBoundingClientRect();
            if (!parent || parent.right <= viewport + 1) {
              overflow.push(`${describe(el)} ends at ${Math.round(box.right)}px`);
            }
          }
        }
      }

      const shortControls: string[] = [];
      if (checkTapHeight) {
        const controls = document.querySelectorAll(
          'main button, main select, main textarea, main [role="button"], main input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])',
        );
        for (const el of controls) {
          const box = el.getBoundingClientRect();
          if (visible(el) && box.height < minHeight - 0.5) {
            shortControls.push(`${describe(el)} is ${Math.round(box.height)}px tall`);
          }
        }
      }
      return { overflow, shortControls };
    },
    { checkTapHeight, minHeight: MOBILE_TAP_HEIGHT },
  );
}

async function review(
  page: Page,
  name: string,
  viewport: (typeof VIEWPORTS)[number],
  { dashboard }: { dashboard: boolean },
) {
  await page.waitForLoadState("networkidle");
  const file = path.join(
    test.info().project.outputDir,
    "ui-review",
    `${name}-${viewport.name}.png`,
  );
  await mkdir(path.dirname(file), { recursive: true });
  const shot = await page.screenshot({
    path: file,
    fullPage: true,
    animations: "disabled",
    // The `next dev` badge floats over content; it isn't part of the product.
    style: "nextjs-portal { display: none !important; }",
  });
  await test.info().attach(`${name}-${viewport.name}`, { body: shot, contentType: "image/png" });

  // Tap height is a dashboard rule; public pages only need to fit the screen.
  const faults = await layoutFaults(page, dashboard && viewport.name === "mobile");
  expect.soft(faults.overflow, `${name} fits a ${viewport.width}px screen`).toEqual([]);
  expect.soft(faults.shortControls, `${name} controls are tappable on mobile`).toEqual([]);
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.name} (${viewport.width}px)`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("public pages", async ({ page }) => {
      for (const { name, path: url } of PUBLIC_PAGES) {
        await test.step(name, async () => {
          await page.goto(url);
          await review(page, name, viewport, { dashboard: false });
        });
      }
    });

    test("owner pages", async ({ page }) => {
      await signIn(page);
      for (const { name, path: url } of OWNER_PAGES) {
        await test.step(name, async () => {
          await page.goto(url);
          await review(page, name, viewport, { dashboard: url.startsWith("/dashboard") });
        });
      }
    });
  });
}
