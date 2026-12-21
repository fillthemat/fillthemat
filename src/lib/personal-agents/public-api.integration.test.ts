import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { authSql, loadLocalEnv } from "@/test/integration-env";
import {
  deletePublicSchoolOwner as deleteSchoolOwner,
  seedPublicSchool as seedSchool,
} from "@/test/seed-public-school";
import { createBookingLink } from "./booking-link";
import { getSchoolDetails, listTrialOfferings, searchSchools } from "./catalog";

loadLocalEnv();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));
const sql = authSql();
const suffix = randomUUID().slice(0, 8);
const publishedOwner = randomUUID();
const draftOwner = randomUUID();
const publishedSlug = `agents-live-${suffix}`;
const draftSlug = `agents-draft-${suffix}`;
let activeOfferingId = "";
let inactiveOfferingId = "";
let draftOfferingId = "";

beforeAll(async () => {
  const live = await seedSchool(sql, {
    ownerId: publishedOwner,
    name: `Agents Live ${suffix}`,
    slug: publishedSlug,
    publishedAt: new Date(),
    offerings: [
      { name: "Kids BJJ", minimumAge: 5, maximumAge: 12 },
      { name: "Retired Muay Thai", active: false },
    ],
  });
  [activeOfferingId, inactiveOfferingId] = live.offeringIds as [string, string];
  await sql`UPDATE public.school_settings SET agent_instructions = ${`private-${suffix}`} WHERE school_id = ${live.schoolId}`;
  const draft = await seedSchool(sql, {
    ownerId: draftOwner,
    name: `Agents Draft ${suffix}`,
    slug: draftSlug,
    offerings: [{ name: "Draft BJJ" }],
  });
  draftOfferingId = draft.offeringIds[0]!;
});

afterAll(async () => {
  await deleteSchoolOwner(sql, publishedOwner);
  await deleteSchoolOwner(sql, draftOwner);
});

it("shows a published school and only its active offerings, without private settings", async () => {
  const details = await getSchoolDetails(publishedSlug);
  expect(details).toMatchObject({ ok: true, school: { slug: publishedSlug } });
  expect(JSON.stringify(details)).not.toContain(`private-${suffix}`);
  expect(JSON.stringify(details)).not.toContain("@local.test");
  const offerings = await listTrialOfferings(publishedSlug);
  if (!offerings.ok) throw new Error(offerings.code);
  expect(offerings.offerings.map((offering) => offering.id)).toEqual([activeOfferingId]);
});

it("hides an unpublished school from every read", async () => {
  expect(await getSchoolDetails(draftSlug)).toEqual({ ok: false, code: "not_found" });
  expect(await listTrialOfferings(draftSlug)).toEqual({ ok: false, code: "not_found" });
  const found = await searchSchools({ query: `Agents Live ${suffix}`, limit: 50, offset: 0 });
  const slugs = found.map((school) => school.slug);
  expect(slugs).toContain(publishedSlug);
  expect(slugs).not.toContain(draftSlug);
});

it("refuses booking links for inactive, unpublished or other schools' offerings and writes nothing", async () => {
  const [before] = await sql`SELECT count(*)::int AS n FROM public.bookings`;
  for (const offeringId of [inactiveOfferingId, draftOfferingId]) {
    expect(
      await createBookingLink({ school: publishedSlug, offeringId, slotId: "any-slot" }),
    ).toEqual({ ok: false, code: "offering_not_found" });
  }
  expect(
    await createBookingLink({ school: draftSlug, offeringId: draftOfferingId, slotId: "any-slot" }),
  ).toEqual({ ok: false, code: "not_found" });
  expect(
    await createBookingLink({
      school: publishedSlug,
      offeringId: activeOfferingId,
      slotId: "made-up",
    }),
  ).toEqual({ ok: false, code: "slot_unavailable" });
  const [after] = await sql`SELECT count(*)::int AS n FROM public.bookings`;
  expect(after?.n).toBe(before?.n);
});
