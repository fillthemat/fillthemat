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

/** What each page is for, so a fresh design keeps its job while changing its look. */
const PAGE_PURPOSE: Record<string, string> = {
  home: "fillthemat.com, the first thing a martial arts school owner sees of the brand, before sign-up. A complete marketing landing page: what Fill the Mat does (a branded AI assistant on the school's own booking page and WhatsApp number that answers prospects' questions and books trial classes, then shows the owner who is coming), how it works, why it beats DMs and contact forms, and sign-up with Facebook or Google. Footer links to Privacy, Terms, Data deletion and admin@fillthemat.com. No invented pricing, customer logos, testimonials or statistics.",
  "sign-in": "Sign-in for school owners (Facebook or Google).",
  "school-page":
    "A school's public booking page, opened by prospects from a social ad on their phone. A branded AI chat assistant answers questions about classes and books a trial class; a persistent Book Trial path lets them pick a class and time without chatting. This is the page that earns the school its pipeline.",
  overview:
    "The owner's home: steps to get the booking page live, then how many trial bookings and leads came in and the booking conversion rate.",
  bookings:
    "Trial classes families have booked, filtered upcoming / past / all. The owner marks Showed or No-show after the class, or cancels an upcoming booking.",
  leads:
    "People who asked about a trial class and want the owner to follow up, with their contact details and what they asked.",
};

function purposeOf(page: string): string {
  if (PAGE_PURPOSE[page]) return PAGE_PURPOSE[page];
  if (page.startsWith("settings-"))
    return `The "${page.slice("settings-".length)}" settings section of the owner dashboard, where the owner configures what their booking page and AI assistant know and say. Keep every field and setting shown.`;
  return "A page of Fill the Mat. Keep everything it lets people do.";
}

/**
 * A from-scratch redesign: new visual language allowed, product and features
 * kept. With `referenceCss`, the page must match a design already chosen, so
 * every page reads as one product.
 */
export function buildFreshPrompt({
  page,
  productBrief,
  referenceCss,
  brief,
}: {
  page: string;
  productBrief: string;
  referenceCss?: string;
  brief?: string;
}): string {
  return [
    `Design "${page}" for Fill the Mat from scratch. ${purposeOf(page)}`,
    "The first two screenshots are the current page at 1280px and 390px. Use them only for what the page contains and does: its content, fields, data and actions. Do not keep its look.",
    "",
    "Be ambitious. Give Fill the Mat a distinctive, confident visual identity that fits martial arts: discipline, energy, community, the mat. It should feel like a premium product a busy school owner trusts, and a page a parent on their phone wants to book from. Choose your own palette, type, layout and hierarchy.",
    "",
    "Keep:",
    "- What the page does. Every field, status, setting and action on it stays possible. Do not invent features, metrics, integrations or data the product doesn't have.",
    "- The same sample data as the screenshots.",
    "- Accessibility: readable contrast, visible focus, status never shown by colour alone, controls at least 44px tall on phones.",
    "",
    "Return one complete, self-contained HTML document of the page, responsive from 390px to 1280px. Inline SVG icons only; no stock photography.",
    ...(referenceCss
      ? [
          "",
          "This page must look like the same product as the other attached screenshots (a page already designed in the new identity). Reuse exactly these design tokens and styles:",
          "<reference_css>",
          referenceCss.trim(),
          "</reference_css>",
        ]
      : []),
    ...(brief ? ["", `Founder brief: ${brief}`] : []),
    "",
    "<product_brief>",
    productBrief.trim(),
    "</product_brief>",
  ].join("\n");
}

/** The design tokens of a chosen design: its `:root` custom properties and font imports. */
export function extractDesignTokens(html: string): string {
  const parts: string[] = [];
  for (const match of html.matchAll(/<link[^>]+fonts\.googleapis[^>]*>/gi)) parts.push(match[0]);
  for (const match of html.matchAll(/@import[^;]+;/g)) parts.push(match[0]);
  for (const match of html.matchAll(/:root\s*\{[^}]*\}/g)) parts.push(match[0]);
  return parts.join("\n");
}
