/**
 * Prompt and response handling for `bun run ui:redesign`, which asks Juice 1
 * (a design model) to redesign one page from its `ui:review` screenshots.
 */

/** Juice 1 on the Vercel AI Gateway (also on OpenRouter as `juice/juice-1`). */
export const DESIGN_MODEL = "juice/juice-1";

/** Juice 1 accepts at most four reference images. */
export const MAX_REFERENCE_IMAGES = 4;

const PAGE_NAME = /^[a-z0-9-]+$/;

export function isPageName(value: string): boolean {
  return PAGE_NAME.test(value);
}

/** Public pages are what prospects see; everything else is the owner dashboard. */
const PUBLIC_PAGES = new Set([
  "home",
  "sign-in",
  "school-page",
  "privacy",
  "terms",
  "data-deletion",
]);

export function buildDesignPrompt({
  page,
  designSystem,
  brief,
}: {
  page: string;
  designSystem: string;
  brief?: string;
}): string {
  const audience = PUBLIC_PAGES.has(page)
    ? "a public page that prospects (parents and adults looking for a martial arts trial class) see"
    : "a page of the owner dashboard, where a martial arts school owner manages trial bookings, leads and settings";
  return [
    `Redesign "${page}" for Fill the Mat, ${audience}.`,
    "The attached screenshots are the current page at 1280px (desktop) and 390px (mobile).",
    "",
    "Keep:",
    "- Every piece of content, label, field, status and action shown. Do not add features, data or marketing copy.",
    "- The existing visual language below: its palette, type scale, spacing and components. Improve the layout, alignment, hierarchy and grouping within it; do not invent a new brand.",
    "- One page heading, and the same navigation.",
    "",
    "Return one complete, self-contained HTML document of the page, responsive from 390px to 1280px, using the same sample data as the screenshots. No generated photography or illustration; this is a working UI.",
    ...(brief ? ["", `Owner brief: ${brief}`] : []),
    "",
    "<design_system>",
    designSystem.trim(),
    "</design_system>",
  ].join("\n");
}

/**
 * Pulls the HTML document out of a reply, whether or not the model wrapped it
 * in a Markdown fence or added a sentence before it.
 */
export function extractHtml(text: string): string | null {
  const fenced = text.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  const body = (fenced?.[1] ?? text).trim();
  const start = body.search(/<!doctype html|<html[\s>]/i);
  if (start < 0) return null;
  const end = body.toLowerCase().lastIndexOf("</html>");
  return end < 0 ? body.slice(start) : body.slice(start, end + "</html>".length);
}
