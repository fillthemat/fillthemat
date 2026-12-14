import { MockLanguageModelV4 } from "ai/test";
import { expect, it } from "vitest";
import { EMPTY_DRAFT } from "./draft";
import { scanSchoolWebsite } from "./scan";

const lookup = async () => [{ address: "93.184.216.34" }];
const fetcher = async () =>
  new Response(
    `<title>Tiger Dojo</title><meta property="og:site_name" content="Tiger Dojo"><p>Kids class Tuesdays 5pm. $120 a month.</p>`,
    { headers: { "content-type": "text/html" } },
  );

it("uses only machine-readable facts without a model", async () => {
  const result = await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model: null });
  expect(result).toMatchObject({
    status: "success",
    url: "https://tigerdojo.com/",
    draft: { name: "Tiger Dojo", pricing: null, offerings: [] },
  });
});

it("merges the model's reading with the structured facts", async () => {
  const model = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            ...EMPTY_DRAFT,
            name: "Tiger Dojo of Austin",
            pricing: "Kids: $120 per month",
            offerings: [
              {
                name: "Kids",
                description: null,
                minimumAge: null,
                maximumAge: null,
                attire: null,
                expectations: null,
                classTimes: [{ dayOfWeek: 2, startTime: "17:00", durationMinutes: null }],
              },
            ],
          }),
        },
      ],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 0, text: 0, reasoning: 0 },
      },
      warnings: [],
    }),
  });
  const result = await scanSchoolWebsite("tigerdojo.com", { fetcher, lookup, model });
  expect(result.status === "success" && result.draft).toMatchObject({
    name: "Tiger Dojo",
    pricing: "Kids: $120 per month",
    offerings: [{ name: "Kids", classTimes: [{ dayOfWeek: 2, startTime: "17:00" }] }],
  });
});

it("reports a site with nothing usable", async () => {
  const empty = async () => new Response("<p></p>", { headers: { "content-type": "text/html" } });
  expect(await scanSchoolWebsite("tigerdojo.com", { fetcher: empty, lookup, model: null })).toEqual(
    { status: "error", code: "nothing_found" },
  );
});
