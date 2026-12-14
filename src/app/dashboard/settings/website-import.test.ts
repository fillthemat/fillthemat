import { expect, it } from "vitest";
import { EMPTY_DRAFT } from "@/lib/website-import/draft";
import { buildImportReview, type CurrentSettings } from "./website-import";

const current: CurrentSettings = {
  published: false,
  name: "Tiger Dojo",
  website: "",
  phone: "",
  address: "",
  city: "Austin",
  country: "US",
  timezone: "America/New_York",
  parkingNotes: "",
  accessNotes: "",
  trialGuidance: "",
  pricing: "Kids: $100",
  welcomeMessage: "",
  logoUrl: "",
  primaryColor: "",
  offeringNames: ["Kids BJJ"],
  faqQuestions: ["Can parents watch?"],
};

const offering = {
  description: null,
  minimumAge: 4,
  maximumAge: null,
  attire: null,
  expectations: null,
  classTimes: [{ dayOfWeek: 1, startTime: "17:00", durationMinutes: null }],
};

it("ticks values that fill empty settings and leaves replacements for the owner", () => {
  const review = buildImportReview(
    {
      ...EMPTY_DRAFT,
      name: "Tiger Dojo",
      phone: "555 123 4567",
      city: "austin",
      timezone: "America/Chicago",
      pricing: "Kids: $120",
    },
    "https://tigerdojo.com/",
    current,
  );
  expect(review.fields.map(({ key, selected }) => [key, selected])).toEqual([
    ["website", true],
    ["phone", true],
    ["timezone", false],
    ["pricing", false],
  ]);
});

it("skips the time zone once the school is published", () => {
  const review = buildImportReview(
    { ...EMPTY_DRAFT, timezone: "America/Chicago" },
    "https://tigerdojo.com/",
    { ...current, published: true, website: "https://tigerdojo.com/" },
  );
  expect(review.fields).toEqual([]);
});

it("offers only new trial classes and questions, within the FAQ limit", () => {
  const review = buildImportReview(
    {
      ...EMPTY_DRAFT,
      offerings: [
        { ...offering, name: "Kids BJJ" },
        { ...offering, name: "Adult Muay Thai" },
      ],
      faqs: [
        { question: "Can parents watch?", answer: "Yes" },
        { question: "Do I need a uniform?", answer: "No" },
      ],
    },
    "https://tigerdojo.com/",
    { ...current, faqQuestions: [...Array(19).keys()].map(String).concat("Can parents watch?") },
  );
  expect(review.offerings).toEqual([
    {
      name: "Adult Muay Thai",
      description: "",
      minimumAge: "4",
      maximumAge: "",
      attire: "",
      expectations: "",
      classTimes: [{ dayOfWeek: 1, startTime: "17:00", durationMinutes: 60 }],
      selected: true,
    },
  ]);
  expect(review.faqs).toEqual([
    { question: "Do I need a uniform?", answer: "No", selected: false },
  ]);
  expect(review.skipped).toEqual({ offerings: 1, faqs: 1 });
});

it("hides suggestions that only differ in formatting, and pre-ticks a country over the default", () => {
  const review = buildImportReview(
    {
      ...EMPTY_DRAFT,
      phone: "647-269-8466",
      address: "295 College St Level B",
      country: "CA",
    },
    "https://www.openmat.ca/",
    {
      ...current,
      website: "https://openmat.ca",
      phone: "(647) 269-8466",
      address: "295 College St, Level B",
    },
  );
  expect(review.fields.map(({ key, selected }) => [key, selected])).toEqual([["country", true]]);
});
