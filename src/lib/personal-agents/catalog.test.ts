import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSchoolDetails,
  listTrialOfferings,
  listTrialSlots,
  schoolSearchSchema,
  searchSchools,
} from "./catalog";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  from: vi.fn(),
  getPublicSchoolBySlug: vi.fn(),
  loadSchoolCatalog: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/schools/public", () => ({
  getPublicSchoolBySlug: mocks.getPublicSchoolBySlug,
  loadSchoolCatalog: mocks.loadSchoolCatalog,
}));

type Call = [method: string, ...args: unknown[]];

function recordingQuery(data: unknown) {
  const calls: Call[] = [];
  const query: Record<string, unknown> = {};
  for (const method of ["select", "not", "eq", "ilike", "or", "in", "order"]) {
    query[method] = (...args: unknown[]) => {
      calls.push([method, ...args]);
      return query;
    };
  }
  query.range = (...args: unknown[]) => {
    calls.push(["range", ...args]);
    return Promise.resolve({ data, error: null });
  };
  return { query, calls };
}

const offeringId = "11111111-1111-4111-8111-111111111111";
const school = {
  id: "school-id",
  slug: "tiger-dojo",
  timezone: "UTC",
  approvedAt: new Date(),
  publishedAt: new Date(),
  name: "Tiger Dojo",
  phone: "+1 555 0100",
  website: "https://tiger.example",
  address: "1 Main St",
  country: "US",
  city: "Austin",
  parkingNotes: "Lot behind",
  accessNotes: null,
  trialGuidance: "Arrive early",
  pricing: "$99/month",
  welcomeMessage: "Hi",
  logoUrl: null,
  primaryColor: "#ff0000",
};
const catalog = {
  offerings: [
    {
      id: offeringId,
      name: "Adult BJJ",
      description: "Gi class",
      minimumAge: 16,
      maximumAge: null,
      expectations: null,
      attire: "Gi",
      active: true,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Hidden",
      description: null,
      minimumAge: null,
      maximumAge: null,
      expectations: null,
      attire: null,
      active: false,
    },
  ],
  windows: [
    {
      id: "44444444-4444-4444-8444-444444444444",
      trialOfferingId: offeringId,
      dayOfWeek: 2,
      startMinute: 18 * 60 + 30,
      durationMinutes: 60,
      capacity: 4,
      active: true,
      label: null,
    },
    {
      id: "55555555-5555-4555-8555-555555555555",
      trialOfferingId: offeringId,
      dayOfWeek: 4,
      startMinute: 9 * 60,
      durationMinutes: 60,
      capacity: 4,
      active: false,
      label: null,
    },
  ],
  occurrences: [],
  faqs: [{ question: "Parking?", answer: "Behind the building" }],
};

beforeEach(() => {
  vi.resetAllMocks();
  process.env.NEXT_PUBLIC_SITE_URL = "https://fillthemat.test";
  mocks.createClient.mockResolvedValue({ from: mocks.from });
  mocks.getPublicSchoolBySlug.mockResolvedValue(school);
  mocks.loadSchoolCatalog.mockResolvedValue(catalog);
});

describe("searchSchools", () => {
  it("reads only published schools with active offerings through the anonymous client", async () => {
    const { query, calls } = recordingQuery([
      {
        slug: "tiger-dojo",
        school_profiles: { name: "Tiger Dojo", city: "Austin", country: "US" },
        trial_offerings: [{ id: offeringId }],
      },
    ]);
    mocks.from.mockReturnValue(query);
    const search = schoolSearchSchema.parse({
      query: "Tiger",
      city: "Austin",
      country: "us",
      discipline: "BJJ",
      limit: "10",
    });
    expect(await searchSchools(search)).toEqual([
      {
        slug: "tiger-dojo",
        name: "Tiger Dojo",
        city: "Austin",
        country: "US",
        bookingPageUrl: "https://fillthemat.test/s/tiger-dojo",
      },
    ]);
    expect(mocks.createClient).toHaveBeenCalledWith({ anonymous: true });
    expect(mocks.from.mock.calls).toEqual([["schools"]]);
    expect(calls).toEqual([
      ["select", "slug, school_profiles!inner(name, city, country), trial_offerings!inner(id)"],
      ["not", "approved_at", "is", null],
      ["not", "published_at", "is", null],
      ["eq", "trial_offerings.active", true],
      ["ilike", "school_profiles.name", "%Tiger%"],
      ["ilike", "school_profiles.city", "%Austin%"],
      ["eq", "school_profiles.country", "US"],
      [
        "or",
        'name.ilike."*BJJ*",description.ilike."*BJJ*"',
        { referencedTable: "trial_offerings" },
      ],
      ["order", "slug"],
      ["range", 0, 9],
    ]);
  });

  it.each([
    "%",
    "_",
    "*",
    "a,description.ilike.*",
    "x)",
    "name.eq.secret,(",
    "a\\b",
    "<script>",
    "a".repeat(81),
  ])("refuses search text that could become filter syntax: %s", (text) => {
    for (const field of ["query", "city", "discipline"]) {
      expect(schoolSearchSchema.safeParse({ [field]: text }).success).toBe(false);
    }
  });

  it("accepts ordinary names and bounds paging", () => {
    expect(
      schoolSearchSchema.parse({ query: "Gracie Barra São Paulo", city: "St. John's" }),
    ).toMatchObject({
      limit: 20,
      offset: 0,
    });
    expect(schoolSearchSchema.safeParse({ limit: 51 }).success).toBe(false);
    expect(schoolSearchSchema.safeParse({ offset: 1001 }).success).toBe(false);
    expect(schoolSearchSchema.safeParse({ country: "USA" }).success).toBe(false);
    expect(schoolSearchSchema.safeParse({ owner: "x" }).success).toBe(false);
  });
});

describe("school details", () => {
  it("looks schools up anonymously and returns only allow-listed public fields", async () => {
    const result = await getSchoolDetails("tiger-dojo");
    expect(mocks.getPublicSchoolBySlug).toHaveBeenCalledWith("tiger-dojo", { anonymous: true });
    expect(mocks.loadSchoolCatalog).toHaveBeenCalledWith("school-id", { anonymous: true });
    if (!result.ok) throw new Error("expected a school");
    expect(Object.keys(result.school).sort()).toEqual(
      [
        "accessNotes",
        "address",
        "bookingPageUrl",
        "city",
        "country",
        "faqs",
        "logoUrl",
        "name",
        "parkingNotes",
        "phone",
        "pricing",
        "slug",
        "timezone",
        "trialGuidance",
        "website",
      ].sort(),
    );
    expect(JSON.stringify(result)).not.toContain("school-id");
  });

  it("reports unpublished schools as not found", async () => {
    mocks.getPublicSchoolBySlug.mockResolvedValue(null);
    expect(await getSchoolDetails("draft")).toEqual({ ok: false, code: "not_found" });
    expect(await listTrialOfferings("draft")).toEqual({ ok: false, code: "not_found" });
    expect(await listTrialSlots({ school: "draft", offeringId })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(mocks.loadSchoolCatalog).not.toHaveBeenCalled();
  });
});

describe("trial offerings and slots", () => {
  it("lists active offerings with their active weekly times", async () => {
    const result = await listTrialOfferings("tiger-dojo");
    if (!result.ok) throw new Error("expected offerings");
    expect(result.offerings).toEqual([
      {
        id: offeringId,
        name: "Adult BJJ",
        description: "Gi class",
        minimumAge: 16,
        maximumAge: null,
        expectations: null,
        attire: "Gi",
        weeklySchedule: [{ day: "Tuesday", startTime: "18:30", durationMinutes: 60, label: null }],
      },
    ]);
  });

  it("computes slots like the landing page and refuses other schools' or inactive offerings", async () => {
    const now = new Date("2026-01-05T00:00:00Z");
    const result = await listTrialSlots({ school: "tiger-dojo", offeringId }, now);
    if (!result.ok) throw new Error("expected slots");
    expect(result.slots.map((slot) => slot.startAt.toISOString())).toEqual([
      "2026-01-06T18:30:00.000Z",
      "2026-01-13T18:30:00.000Z",
    ]);
    for (const other of [
      "22222222-2222-4222-8222-222222222222",
      "99999999-9999-4999-8999-999999999999",
    ]) {
      expect(await listTrialSlots({ school: "tiger-dojo", offeringId: other }, now)).toEqual({
        ok: false,
        code: "offering_not_found",
      });
    }
    expect(
      await listTrialSlots({ school: "tiger-dojo", offeringId, participantAge: 10 }, now),
    ).toEqual({ ok: false, code: "ineligible" });
  });
});

describe("personal-agent module boundaries", () => {
  // The public catalog must never use the RLS-bypassing secret client, and
  // nothing here may create a booking or lead.
  it("never imports the secret client or booking and lead writers", () => {
    const dir = path.dirname(new URL(import.meta.url).pathname);
    const sources = readdirSync(dir).filter(
      (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
    );
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) {
      const source = readFileSync(path.join(dir, file), "utf8");
      for (const forbidden of [
        "@/lib/supabase/admin",
        "@/lib/schedule/book-slot",
        "@/lib/leads/create-lead",
        "@/lib/security/limits",
        "school_settings",
        "createAdminClient",
      ]) {
        expect(source, `${file} must not use ${forbidden}`).not.toContain(forbidden);
      }
      // Direct queries may only touch public catalog tables; everything else
      // goes through the landing page's own loaders in `@/lib/schools/public`.
      for (const match of source.matchAll(/\.from\(\s*["'`]([^"'`]+)["'`]/g)) {
        expect(["schools"], `${file} queries ${match[1]}`).toContain(match[1]);
      }
    }
  });
});
