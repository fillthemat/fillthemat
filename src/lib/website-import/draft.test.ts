import { expect, it } from "vitest";
import { EMPTY_DRAFT, mergeDrafts, sanitizeDraft, structuredDraft } from "./draft";
import { parsePage } from "./html";

it("reads business facts and FAQs from schema.org markup", () => {
  const page = parsePage(
    `<meta name="theme-color" content="#1e3a8a">
    <script type="application/ld+json">{"@graph":[
      {"@type":["LocalBusiness","SportsActivityLocation"],"name":"Tiger Dojo","telephone":"+1 555 123 4567",
       "logo":{"@type":"ImageObject","url":"https://tigerdojo.com/logo.png"},
       "address":{"streetAddress":"120 Main St","addressLocality":"Austin","addressCountry":"us"}},
      {"@type":"FAQPage","mainEntity":[]},
      {"@type":"Question","name":"Can parents watch?","acceptedAnswer":{"@type":"Answer","text":"Yes, from the benches."}}
    ]}</script>`,
    "https://tigerdojo.com/",
  );
  expect(structuredDraft([page])).toMatchObject({
    name: "Tiger Dojo",
    phone: "+1 555 123 4567",
    address: "120 Main St",
    city: "Austin",
    country: "US",
    logoUrl: "https://tigerdojo.com/logo.png",
    primaryColor: "#1E3A8A",
    faqs: [{ question: "Can parents watch?", answer: "Yes, from the benches." }],
  });
});

it("drops values that could not be saved", () => {
  const draft = sanitizeDraft({
    ...EMPTY_DRAFT,
    country: "USA",
    timezone: "Mars/Olympus",
    primaryColor: "red",
    logoUrl: "http://tigerdojo.com/logo.png",
    offerings: [
      {
        name: "Kids BJJ",
        description: null,
        minimumAge: 12,
        maximumAge: 7,
        attire: null,
        expectations: null,
        classTimes: [
          { dayOfWeek: 2, startTime: "5:00 PM", durationMinutes: 45 },
          { dayOfWeek: 9, startTime: "17:00", durationMinutes: 45 },
          { dayOfWeek: 4, startTime: "25:00", durationMinutes: 45 },
          { dayOfWeek: 4, startTime: "17:30", durationMinutes: 5 },
        ],
      },
      {
        name: "kids bjj",
        description: null,
        minimumAge: null,
        maximumAge: null,
        attire: null,
        expectations: null,
        classTimes: [],
      },
    ],
  });
  expect(draft.country).toBeNull();
  expect(draft.timezone).toBeNull();
  expect(draft.primaryColor).toBeNull();
  expect(draft.logoUrl).toBeNull();
  expect(draft.offerings).toEqual([
    {
      name: "Kids BJJ",
      description: null,
      minimumAge: 7,
      maximumAge: 12,
      attire: null,
      expectations: null,
      classTimes: [
        { dayOfWeek: 2, startTime: "17:00", durationMinutes: 45 },
        { dayOfWeek: 4, startTime: "17:30", durationMinutes: null },
      ],
    },
  ]);
});

it.each([
  ["5:00 PM", "17:00"],
  ["5:30pm", "17:30"],
  ["5:00 p.m.", "17:00"],
  ["12:15 PM", "12:15"],
  ["12:00 AM", "00:00"],
  ["9:00 am", "09:00"],
  ["17:00 PM", "17:00"],
  ["17:00:00", "17:00"],
  ["9:05", "09:05"],
])("reads the class time %s as %s", (startTime, expected) => {
  const draft = sanitizeDraft({
    ...EMPTY_DRAFT,
    offerings: [
      {
        name: "Kids BJJ",
        description: null,
        minimumAge: null,
        maximumAge: null,
        attire: null,
        expectations: null,
        classTimes: [{ dayOfWeek: 2, startTime, durationMinutes: 45 }],
      },
    ],
  });
  expect(draft.offerings[0]?.classTimes[0]?.startTime).toBe(expected);
});

it("prefers the primary draft and fills gaps from the fallback", () => {
  const merged = mergeDrafts(
    { ...EMPTY_DRAFT, name: "Tiger Dojo", faqs: [{ question: "Q?", answer: "A" }] },
    {
      ...EMPTY_DRAFT,
      name: "Tiger Dojo Austin",
      pricing: "Kids: $120/month",
      faqs: [{ question: "q?", answer: "Other" }],
    },
  );
  expect(merged.name).toBe("Tiger Dojo");
  expect(merged.pricing).toBe("Kids: $120/month");
  expect(merged.faqs).toEqual([{ question: "Q?", answer: "A" }]);
});

it("trims marketing titles off names and ignores white or black theme colours", () => {
  const page = parsePage(
    `<meta property="og:site_name" content="Tribu Athletic Jiu Jitsu Club — Jiu Jitsu Retreats | Tribu">
     <meta name="theme-color" content="#ffffff">
     <img alt="instagram logo" src="/ig.svg"><img alt="logo" src="/logo-small.png">`,
    "https://tribu.example/",
  );
  expect(structuredDraft([page])).toMatchObject({
    name: "Tribu Athletic Jiu Jitsu Club",
    primaryColor: null,
    logoUrl: "https://tribu.example/logo-small.png",
  });
});
