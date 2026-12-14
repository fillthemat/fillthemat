import { MockLanguageModelV4 } from "ai/test";
import { expect, it, vi } from "vitest";
import { EMPTY_DRAFT } from "./draft";
import { scanSchoolWebsite } from "./scan";

const lookup = async () => [{ address: "93.184.216.34" }];

const pages: Record<string, string> = {
  "https://tigerdojo.com/": `<title>Tiger Dojo</title><meta property="og:site_name" content="Tiger Dojo">
    <a href="/horario">Horario</a><a href="/blog">Blog</a><p>Clases para niños.</p>
    <img alt="Current schedule" src="https://cdn.tigerdojo.com/schedule.jpg">`,
  "https://tigerdojo.com/horario": `<p>Niños: martes 17:00. 60 USD al mes.</p>`,
  "https://tigerdojo.com/sitemap.xml": `<urlset><url><loc>https://tigerdojo.com/precios</loc></url></urlset>`,
};

function siteFetcher() {
  return vi.fn(async (input: RequestInfo | URL) => {
    if (String(input) === "https://cdn.tigerdojo.com/schedule.jpg") {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        headers: { "content-type": "image/jpeg" },
      });
    }
    const body = pages[String(input)];
    if (body == null) return new Response("missing", { status: 404 });
    const type = String(input).endsWith(".xml") ? "application/xml" : "text/html";
    return new Response(body, { headers: { "content-type": type } });
  });
}

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

const answer = {
  ...EMPTY_DRAFT,
  name: "Tiger Dojo Madrid",
  pricing: "Niños: 60 USD al mes",
  offerings: [
    {
      name: "Niños",
      description: null,
      minimumAge: null,
      maximumAge: null,
      attire: null,
      expectations: null,
      classTimes: [{ dayOfWeek: 2, startTime: "17:00", durationMinutes: null }],
    },
  ],
};

/** Opens each page (or `image:` URL) in `visits`, one per step, then answers. */
function browsingModel(visits: string[]) {
  const prompts: string[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: async ({ prompt }) => {
      prompts.push(JSON.stringify(prompt));
      const step = prompt.filter((message) => message.role === "tool").length;
      const url = visits[step];
      if (url) {
        return {
          content: [
            {
              type: "tool-call",
              toolCallId: `call-${step}`,
              toolName: url.startsWith("image:") ? "view_image" : "open_page",
              input: JSON.stringify({ url: url.replace(/^image:/, "") }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage,
          warnings: [],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(answer) }],
        finishReason: { unified: "stop", raw: undefined },
        usage,
        warnings: [],
      };
    },
  });
  return { model, prompts };
}

it("without a model, reads keyword pages from links and the sitemap for structured facts", async () => {
  const fetcher = siteFetcher();
  const result = await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model: null });
  expect(result).toMatchObject({
    status: "success",
    url: "https://tigerdojo.com/",
    pagesRead: 2,
    draft: { name: "Tiger Dojo", pricing: null, offerings: [] },
  });
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual(
    expect.arrayContaining(["https://tigerdojo.com/horario", "https://tigerdojo.com/precios"]),
  );
});

it("lets the model choose pages, shows it sitemap links, and merges its answer", async () => {
  const fetcher = siteFetcher();
  const { model, prompts } = browsingModel(["https://tigerdojo.com/horario"]);
  const result = await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model });
  expect(prompts[0]).toContain("https://tigerdojo.com/precios");
  expect(prompts[1]).toContain("martes 17:00");
  expect(result).toMatchObject({
    status: "success",
    pagesRead: 2,
    draft: {
      // schema.org and meta facts win over the model's reading.
      name: "Tiger Dojo",
      pricing: "Niños: 60 USD al mes",
      offerings: [{ name: "Niños", classTimes: [{ dayOfWeek: 2, startTime: "17:00" }] }],
    },
  });
});

it("keeps the model on the school's own site", async () => {
  const fetcher = siteFetcher();
  const { model, prompts } = browsingModel(["https://evil.example/steal", "http://127.0.0.1/"]);
  const result = await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model });
  expect(result.status).toBe("success");
  expect(fetcher.mock.calls.map(([url]) => new URL(String(url)).hostname)).not.toContain(
    "evil.example",
  );
  expect(prompts[1]).toContain("Only pages on the school's own site can be opened.");
  expect(prompts[2]).toContain("Only pages on the school's own site can be opened.");
});

it("falls back to structured facts when the model fails", async () => {
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      throw new Error("gateway down");
    },
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const result = await scanSchoolWebsite("tigerdojo.com", {
    fetcher: siteFetcher(),
    lookup,
    model,
  });
  expect(result).toMatchObject({ status: "success", draft: { name: "Tiger Dojo", offerings: [] } });
});

it("reports a site with nothing usable", async () => {
  const empty = async () => new Response("<p></p>", { headers: { "content-type": "text/html" } });
  expect(await scanSchoolWebsite("tigerdojo.com", { fetcher: empty, lookup, model: null })).toEqual(
    { status: "error", code: "nothing_found" },
  );
});

it("shows the model a schedule picture a page listed, and nothing else", async () => {
  const fetcher = siteFetcher();
  const { model, prompts } = browsingModel([
    "image:https://evil.example/x.png",
    "image:https://cdn.tigerdojo.com/schedule.jpg",
  ]);
  await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model });
  expect(prompts[0]).toContain("https://cdn.tigerdojo.com/schedule.jpg (Current schedule)");
  expect(prompts[1]).toContain("Only images listed under <images> can be viewed.");
  expect(prompts[2]).toContain('"mediaType":"image/jpeg"');
  expect(fetcher.mock.calls.map(([url]) => String(url))).not.toContain(
    "https://evil.example/x.png",
  );
});
