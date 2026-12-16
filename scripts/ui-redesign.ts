/**
 * Asks Juice 1, a design model, to redesign one page from its `ui:review`
 * screenshots, then renders the result at the same widths for comparison.
 *
 *   bun run ui:review                       # screenshots in test-results/ui-review/
 *   bun run ui:redesign bookings [--brief "Make the row actions easier to scan"]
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
  DESIGN_MODEL,
  extractHtml,
  isPageName,
  MAX_REFERENCE_IMAGES,
} from "./ui-redesign/prompt";

const root = resolve(import.meta.dir, "..");
const reviewDir = join(root, "test-results", "ui-review");
// Outside test-results/, which Playwright empties at the start of every run.
const outDir = join(root, ".ui-redesign");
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

async function main() {
  const args = process.argv.slice(2);
  const page = args[0];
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

  const designSystem = await readFile(join(root, "docs", "dashboard-design-system.md"), "utf8");
  const prompt = buildDesignPrompt({ page, designSystem, brief: flag(args, "brief") });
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
          ...data.slice(0, MAX_REFERENCE_IMAGES).map((bytes) => ({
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
    const raw = join(outDir, `${page}.txt`);
    await writeFile(raw, result.text);
    fail(`${DESIGN_MODEL} returned no HTML document. Its reply is in ${raw}`);
  }
  const htmlPath = join(outDir, `${page}.html`);
  await writeFile(htmlPath, html);
  await Promise.all(
    VIEWPORTS.map(({ name }, index) =>
      writeFile(join(outDir, `${page}-before-${name}.png`), data[index]!),
    ),
  );

  const browser = await chromium.launch();
  try {
    for (const viewport of VIEWPORTS) {
      const tab = await browser.newPage({ viewport });
      await tab.goto(`file://${htmlPath}`, { waitUntil: "load" });
      await tab.screenshot({
        path: join(outDir, `${page}-${viewport.name}.png`),
        fullPage: true,
        // Juice designs fade content in; finish those animations before capture.
        animations: "disabled",
      });
      await tab.close();
    }
  } finally {
    await browser.close();
  }

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `Done in ${seconds}s (${result.usage.inputTokens ?? "?"} in / ${result.usage.outputTokens ?? "?"} out tokens).`,
  );
  console.log(`Design:   ${htmlPath}`);
  console.log(`Compare:  ${outDir}/${page}-before-{desktop,mobile}.png`);
  console.log(`     vs.  ${outDir}/${page}-{desktop,mobile}.png`);
}

await main();
