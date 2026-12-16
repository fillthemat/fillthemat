/**
 * Asks Juice 1, a design model, to redesign one page from its `ui:review`
 * screenshots, then renders the result at the same widths for comparison.
 *
 *   bun run ui:review                       # screenshots in test-results/ui-review/
 *   bun run ui:redesign bookings [--brief "Make the row actions easier to scan"]
 *   bun run ui:redesign school-page --fresh            # new visual identity
 *   bun run ui:redesign bookings --fresh --match school-page
 *
 * --fresh designs from scratch against docs/product-brief.md instead of
 * polishing within the current design system; results go to .ui-redesign/fresh/.
 * --match <page> makes a fresh design reuse an earlier fresh design's tokens
 * and look, so pages read as one product. --as <name> saves under another
 * name, to keep several takes on one page. --render-only re-screenshots a
 * saved design (named by its saved name) without calling the model.
 *
 * Writes .ui-redesign/<page>.html, the design rendered as <page>-desktop.png
 * and <page>-mobile.png, and the screenshots it started from as
 * <page>-before-desktop.png and <page>-before-mobile.png. The HTML is a reference for the coding agent, not code to
 * ship: rebuild the parts worth keeping with our components and tokens.
 * Uses the AI Gateway credentials from `bunx vercel env pull`. One run takes
 * one to three minutes and costs roughly $0.10–0.50.
 */
import { chromium } from "@playwright/test";
import { gateway, generateText } from "ai";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { hasGatewayToken } from "../src/lib/ai/gateway-token";
import {
  buildDesignPrompt,
  buildFreshPrompt,
  DESIGN_MODEL,
  extractDesignTokens,
  extractHtml,
  isPageName,
  MAX_REFERENCE_IMAGES,
} from "./ui-redesign/prompt";

const root = resolve(import.meta.dir, "..");
const reviewDir = join(root, "test-results", "ui-review");
// Outside test-results/, which Playwright empties at the start of every run.
const baseOutDir = join(root, ".ui-redesign");
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function flag(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index < 0 ? undefined : args[index + 1];
}

/**
 * Screenshots a design at both widths. Juice pages reveal sections as they
 * scroll into view and fade content in, so scroll the whole page first and
 * finish animations before capturing.
 */
async function renderDesign(htmlPath: string, outDir: string, name: string) {
  const browser = await chromium.launch();
  try {
    for (const viewport of VIEWPORTS) {
      const tab = await browser.newPage({ viewport });
      await tab.goto(`file://${htmlPath}`, { waitUntil: "load" });
      await tab.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 120));
        }
        window.scrollTo(0, 0);
      });
      await tab.waitForTimeout(800);
      await tab.screenshot({
        path: join(outDir, `${name}-${viewport.name}.png`),
        fullPage: true,
        animations: "disabled",
      });
      await tab.close();
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const page = args[0];
  if (args.includes("--render-only") && page && isPageName(page)) {
    // Re-screenshot a saved design without calling the model again.
    const dir = args.includes("--fresh") ? join(baseOutDir, "fresh") : baseOutDir;
    await renderDesign(join(dir, `${page}.html`), dir, page);
    return;
  }
  const shots = await readdir(reviewDir).catch(() => [] as string[]);
  const pages = [
    ...new Set(shots.map((file) => file.replace(/-(desktop|mobile)\.png$/, ""))),
  ].sort();
  if (!page || page.startsWith("--") || !isPageName(page)) {
    fail(
      `Usage: bun run ui:redesign <page> [--brief "..."]\nPages: ${pages.join(", ") || "none yet; run bun run ui:review first"}`,
    );
  }
  if (!hasGatewayToken())
    fail("No AI Gateway credentials. Run `bunx vercel env pull` (or set AI_GATEWAY_API_KEY).");

  const images = VIEWPORTS.map(({ name }) => join(reviewDir, `${page}-${name}.png`));
  const data = await Promise.all(images.map((file) => readFile(file).catch(() => null)));
  if (data.some((bytes) => !bytes)) {
    fail(
      `No ui:review screenshots for "${page}". Run bun run ui:review first. Pages: ${pages.join(", ")}`,
    );
  }

  const fresh = args.includes("--fresh");
  const outDir = fresh ? join(baseOutDir, "fresh") : baseOutDir;
  const match = flag(args, "match");
  const references: Buffer[] = [];
  let referenceCss: string | undefined;
  if (match) {
    if (!fresh || !isPageName(match)) fail("--match <page> needs --fresh and a page name.");
    const refHtml = await readFile(join(outDir, `${match}.html`), "utf8").catch(() => null);
    if (!refHtml) fail(`No fresh design for "${match}" yet. Run it with --fresh first.`);
    referenceCss = extractDesignTokens(refHtml);
    for (const { name } of VIEWPORTS) {
      const shot = await readFile(join(outDir, `${match}-${name}.png`)).catch(() => null);
      if (shot) references.push(shot);
    }
  }
  const brief = flag(args, "brief");
  const prompt = fresh
    ? buildFreshPrompt({
        page,
        productBrief: await readFile(join(root, "docs", "product-brief.md"), "utf8"),
        referenceCss,
        brief,
      })
    : buildDesignPrompt({
        page,
        designSystem: await readFile(join(root, "docs", "dashboard-design-system.md"), "utf8"),
        brief,
      });
  console.log(`Asking ${DESIGN_MODEL} to redesign "${page}" (one to three minutes)…`);
  const started = Date.now();
  const result = await generateText({
    model: gateway(DESIGN_MODEL),
    abortSignal: AbortSignal.timeout(6 * 60_000),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          ...[...data, ...references].slice(0, MAX_REFERENCE_IMAGES).map((bytes) => ({
            type: "file" as const,
            mediaType: "image/png",
            data: bytes!,
          })),
        ],
      },
    ],
  });
  const html = extractHtml(result.text);
  await mkdir(outDir, { recursive: true });
  if (!html) {
    const raw = join(outDir, `${flag(args, "as") ?? page}.txt`);
    await writeFile(raw, result.text);
    fail(`${DESIGN_MODEL} returned no HTML document. Its reply is in ${raw}`);
  }
  const name = flag(args, "as") ?? page;
  if (!isPageName(name)) fail("--as takes a name of lowercase letters, digits and hyphens.");
  const htmlPath = join(outDir, `${name}.html`);
  await writeFile(htmlPath, html);
  await Promise.all(
    VIEWPORTS.map((viewport, index) =>
      writeFile(join(outDir, `${name}-before-${viewport.name}.png`), data[index]!),
    ),
  );

  await renderDesign(htmlPath, outDir, name);

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `Done in ${seconds}s (${result.usage.inputTokens ?? "?"} in / ${result.usage.outputTokens ?? "?"} out tokens).`,
  );
  console.log(`Design:   ${htmlPath}`);
  console.log(`Compare:  ${outDir}/${name}-before-{desktop,mobile}.png`);
  console.log(`     vs.  ${outDir}/${name}-{desktop,mobile}.png`);
}

await main();
