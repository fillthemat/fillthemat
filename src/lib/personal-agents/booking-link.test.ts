import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SchoolCatalog } from "@/lib/ai/context";
import { encodeSlotId } from "@/lib/schedule/slot-id";
import {
  bookingLinkRequestSchema,
  createBookingLink,
  resolveLinkedTrial,
  signBookingLink,
  verifyBookingLink,
} from "./booking-link";

const mocks = vi.hoisted(() => ({
  getPublicSchoolBySlug: vi.fn(),
  loadSchoolCatalog: vi.fn(),
  bookSlot: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/schools/public", () => ({
  getPublicSchoolBySlug: mocks.getPublicSchoolBySlug,
  loadSchoolCatalog: mocks.loadSchoolCatalog,
}));
// Tripwires: making a link must never reach the booking or privileged paths.
vi.mock("@/lib/schedule/book-slot", () => ({ bookSlot: mocks.bookSlot }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));

const now = new Date("2026-01-05T00:00:00Z"); // Monday
const offeringId = "11111111-1111-4111-8111-111111111111";
const kidsOfferingId = "22222222-2222-4222-8222-222222222222";
const otherSchoolOfferingId = "33333333-3333-4333-8333-333333333333";
const windowId = "44444444-4444-4444-8444-444444444444";
const slotStart = new Date("2026-01-06T18:00:00Z");
const slotId = encodeSlotId(windowId, slotStart);
const school = {
  id: "school-id",
  slug: "tiger-dojo",
  timezone: "UTC",
  name: "Tiger Dojo",
  city: "Austin",
  country: "US",
};

const offeringText = { description: null, attire: null, expectations: null };

function catalog(overrides: { capacity?: number; bookedCount?: number } = {}): SchoolCatalog {
  return {
    offerings: [
      {
        id: offeringId,
        name: "Adult BJJ",
        minimumAge: 16,
        maximumAge: null,
        active: true,
        ...offeringText,
      },
      {
        id: kidsOfferingId,
        name: "Kids",
        minimumAge: 5,
        maximumAge: 12,
        active: false,
        ...offeringText,
      },
    ],
    windows: [
      {
        id: windowId,
        trialOfferingId: offeringId,
        dayOfWeek: 2,
        startMinute: 18 * 60,
        durationMinutes: 60,
        capacity: overrides.capacity ?? 4,
        active: true,
        label: null,
      },
    ],
    occurrences:
      overrides.bookedCount == null
        ? []
        : [
            {
              trialWindowId: windowId,
              startAt: slotStart,
              capacity: overrides.capacity ?? 4,
              bookedCount: overrides.bookedCount,
            },
          ],
    faqs: [],
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.SUPABASE_SECRET_KEY = "test-secret";
  process.env.NEXT_PUBLIC_SITE_URL = "https://fillthemat.test";
  mocks.getPublicSchoolBySlug.mockResolvedValue(school);
  mocks.loadSchoolCatalog.mockResolvedValue(catalog());
});

const fields = { slug: "tiger-dojo", offeringId, slotId };
const expiresAt = new Date(now.getTime() + 60 * 60_000);

describe("booking link signatures", () => {
  it("accepts a link for exactly the school, class and slot it was signed for", () => {
    const link = signBookingLink(fields, expiresAt);
    expect(verifyBookingLink({ ...fields, link }, now)).toBe(true);
  });

  it.each([
    ["another school", { slug: "other-dojo" }],
    ["another class", { offeringId: kidsOfferingId }],
    ["another slot", { slotId: encodeSlotId(windowId, new Date("2026-01-13T18:00:00Z")) }],
  ])("refuses a link moved to %s", (_label, change) => {
    const link = signBookingLink(fields, expiresAt);
    expect(verifyBookingLink({ ...fields, ...change, link }, now)).toBe(false);
  });

  it("refuses expired, extended, forged and malformed links", () => {
    const link = signBookingLink(fields, expiresAt);
    expect(verifyBookingLink({ ...fields, link }, expiresAt)).toBe(false);
    const [, sig] = link.split(".");
    const extended = `${Math.floor(expiresAt.getTime() / 1000) + 3600}.${sig}`;
    expect(verifyBookingLink({ ...fields, link: extended }, now)).toBe(false);
    const flipped = `${link.slice(0, -1)}${link.endsWith("A") ? "B" : "A"}`;
    expect(verifyBookingLink({ ...fields, link: flipped }, now)).toBe(false);
    for (const bad of ["", "abc", `${link}.x`, `-1.${sig}`, "9999999999999.x"]) {
      expect(verifyBookingLink({ ...fields, link: bad }, now)).toBe(false);
    }
  });

  it("refuses a far-future link even when correctly signed", () => {
    const farFuture = new Date(now.getTime() + 7 * 24 * 60 * 60_000);
    const link = signBookingLink(fields, farFuture);
    expect(verifyBookingLink({ ...fields, link }, now)).toBe(false);
  });

  it("refuses links signed with another key, and every link when no key is set", () => {
    const link = signBookingLink(fields, expiresAt);
    process.env.SUPABASE_SECRET_KEY = "rotated-secret";
    expect(verifyBookingLink({ ...fields, link }, now)).toBe(false);
    delete process.env.SUPABASE_SECRET_KEY;
    expect(verifyBookingLink({ ...fields, link }, now)).toBe(false);
    expect(() => signBookingLink(fields, expiresAt)).toThrow("SUPABASE_SECRET_KEY");
  });
});

describe("createBookingLink", () => {
  it("returns a prefilled, expiring link and creates nothing", async () => {
    const result = await createBookingLink({ school: "tiger-dojo", offeringId, slotId }, now);
    expect(result).toMatchObject({
      ok: true,
      bookingCreated: false,
      expiresAt: "2026-01-05T01:00:00.000Z",
      offering: { id: offeringId, name: "Adult BJJ" },
      slot: { slotId, startAt: slotStart.toISOString(), remaining: 4 },
    });
    if (!result.ok) throw new Error("expected a link");
    const url = new URL(result.confirmationUrl);
    expect(url.origin + url.pathname).toBe("https://fillthemat.test/s/tiger-dojo");
    expect(url.hash).toBe("#book");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      class: offeringId,
      slot: slotId,
      link: expect.stringMatching(/^\d+\.[\w-]{43}$/),
      utm_source: "ai-assistant",
      utm_medium: "personal-agent",
    });
    expect(verifyBookingLink({ ...fields, link: url.searchParams.get("link") ?? "" }, now)).toBe(
      true,
    );
    expect(mocks.bookSlot).not.toHaveBeenCalled();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.getPublicSchoolBySlug).toHaveBeenCalledWith("tiger-dojo", { anonymous: true });
    expect(mocks.loadSchoolCatalog).toHaveBeenCalledWith("school-id", { anonymous: true });
  });

  it("refuses unpublished or unknown schools", async () => {
    mocks.getPublicSchoolBySlug.mockResolvedValue(null);
    expect(await createBookingLink({ school: "draft-dojo", offeringId, slotId }, now)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it.each([
    ["another school's class", otherSchoolOfferingId],
    ["an inactive class", kidsOfferingId],
  ])("refuses %s", async (_label, id) => {
    expect(await createBookingLink({ school: "tiger-dojo", offeringId: id, slotId }, now)).toEqual({
      ok: false,
      code: "offering_not_found",
    });
  });

  it("refuses an ineligible age", async () => {
    expect(
      await createBookingLink({ school: "tiger-dojo", offeringId, slotId, participantAge: 9 }, now),
    ).toEqual({ ok: false, code: "ineligible" });
  });

  it.each([
    [
      "full",
      () => {
        mocks.loadSchoolCatalog.mockResolvedValue(catalog({ bookedCount: 4 }));
      },
      now,
    ],
    ["inside the minimum lead time", () => {}, new Date("2026-01-06T17:00:00Z")],
    ["past", () => {}, new Date("2026-01-07T00:00:00Z")],
  ] satisfies [string, () => void, Date][])(
    "refuses a %s trial time",
    async (_label, arrange, at) => {
      arrange();
      expect(await createBookingLink({ school: "tiger-dojo", offeringId, slotId }, at)).toEqual({
        ok: false,
        code: "slot_unavailable",
      });
    },
  );

  it("refuses forged slot IDs, including another window's", async () => {
    for (const forged of [
      "not-a-slot",
      encodeSlotId("55555555-5555-4555-8555-555555555555", slotStart),
      encodeSlotId(windowId, new Date("2026-01-06T19:00:00Z")),
    ]) {
      expect(
        await createBookingLink({ school: "tiger-dojo", offeringId, slotId: forged }, now),
      ).toEqual({ ok: false, code: "slot_unavailable" });
    }
  });
});

describe("booking link requests", () => {
  it("refuses contact details or any field an agent should not send", () => {
    for (const extra of [
      { email: "parent@example.com" },
      { phone: "+15555550100" },
      { contact: { name: "Pat" } },
      { participantName: "Sam" },
      { idempotencyKey: "00000000-0000-4000-8000-000000000000" },
      { preview: true },
    ]) {
      expect(
        bookingLinkRequestSchema.safeParse({ school: "tiger-dojo", offeringId, slotId, ...extra })
          .success,
      ).toBe(false);
    }
  });
});

describe("resolveLinkedTrial", () => {
  const base = { slug: "tiger-dojo", timezone: "UTC", catalog: catalog() };

  it("preselects the linked class and time while the slot is open", () => {
    const link = signBookingLink(fields, expiresAt);
    expect(
      resolveLinkedTrial({ ...base, params: { class: offeringId, slot: slotId, link } }, now),
    ).toEqual({
      offeringId,
      slotId,
      offeringName: "Adult BJJ",
      whenLabel: "Tuesday, January 6 at 6:00 PM",
    });
  });

  it("ignores missing, tampered, expired and filled links", () => {
    const link = signBookingLink(fields, expiresAt);
    expect(
      resolveLinkedTrial({ ...base, params: { class: offeringId, slot: slotId } }, now),
    ).toBeNull();
    expect(
      resolveLinkedTrial(
        { ...base, slug: "other-dojo", params: { class: offeringId, slot: slotId, link } },
        now,
      ),
    ).toBeNull();
    expect(
      resolveLinkedTrial(
        { ...base, params: { class: offeringId, slot: slotId, link } },
        new Date(expiresAt.getTime() + 1000),
      ),
    ).toBeNull();
    expect(
      resolveLinkedTrial(
        {
          ...base,
          catalog: catalog({ bookedCount: 4 }),
          params: { class: offeringId, slot: slotId, link },
        },
        now,
      ),
    ).toBeNull();
  });
});
