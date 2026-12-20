import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  WEB_TURNS_PER_IP_PER_DAY,
  WEB_TURNS_PER_IP_PER_HOUR,
  WEB_TURNS_PER_SCHOOL_PER_DAY,
} from "@/lib/security/request-limits";
import { authSql, loadLocalEnv } from "@/test/integration-env";
import {
  deletePublicSchoolOwner as deleteSchoolOwner,
  seedPublicSchool as seedSchool,
} from "@/test/seed-public-school";
import { claimWebTurn } from "./conversation-store";

loadLocalEnv();
vi.mock("server-only", () => ({}));
const sql = authSql();
const suffix = randomUUID().slice(0, 8);
const ownerIds = [randomUUID(), randomUUID()];
const schoolIds: string[] = [];

beforeAll(async () => {
  for (const [index, ownerId] of ownerIds.entries()) {
    const seeded = await seedSchool(sql, {
      ownerId,
      name: `Budget School ${index}`,
      slug: `budget-${index}-${suffix}`,
      publishedAt: new Date(),
      offerings: [{ name: "BJJ" }],
    });
    schoolIds.push(seeded.schoolId);
  }
});

afterAll(async () => {
  for (const ownerId of ownerIds) await deleteSchoolOwner(sql, ownerId);
});

const minutes = (base: Date, count: number) => new Date(base.getTime() + count * 60_000);

it("caps one IP per hour across schools, then frees Turns as the hour passes", async () => {
  const ip = randomUUID();
  const start = new Date("2026-12-01T10:00:00Z");
  for (let index = 0; index < WEB_TURNS_PER_IP_PER_HOUR; index++) {
    const schoolId = schoolIds[index % 2]!;
    expect(await claimWebTurn({ schoolId, ip, preview: false, now: minutes(start, 0) })).toBe(null);
  }
  expect(
    await claimWebTurn({ schoolId: schoolIds[1]!, ip, preview: true, now: minutes(start, 1) }),
  ).toBe("ip_limit");
  // Another visitor is unaffected.
  expect(
    await claimWebTurn({ schoolId: schoolIds[0]!, ip: randomUUID(), preview: false, now: start }),
  ).toBe(null);
  expect(
    await claimWebTurn({ schoolId: schoolIds[0]!, ip, preview: false, now: minutes(start, 61) }),
  ).toBe(null);
});

it("caps one IP per day", async () => {
  const ip = randomUUID();
  const start = new Date("2026-12-02T00:00:00Z");
  // Spread over the day so the hourly cap never binds.
  for (let index = 0; index < WEB_TURNS_PER_IP_PER_DAY; index++) {
    expect(
      await claimWebTurn({
        schoolId: schoolIds[0]!,
        ip,
        preview: false,
        now: minutes(start, index * 10),
      }),
    ).toBe(null);
  }
  expect(
    await claimWebTurn({
      schoolId: schoolIds[0]!,
      ip,
      preview: false,
      now: minutes(start, WEB_TURNS_PER_IP_PER_DAY * 10),
    }),
  ).toBe("ip_limit");
});

it("caps a school per day across visitors, but not the owner's preview", async () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const schoolId = schoolIds[1]!;
  await sql`INSERT INTO public.web_turn_claims (school_id, ip_hash, preview, created_at)
    SELECT ${schoolId}, 'seed-' || g, false, ${now} - interval '1 minute'
    FROM generate_series(1, ${WEB_TURNS_PER_SCHOOL_PER_DAY}) g`;
  expect(await claimWebTurn({ schoolId, ip: randomUUID(), preview: false, now })).toBe(
    "school_limit",
  );
  expect(await claimWebTurn({ schoolId, ip: randomUUID(), preview: true, now })).toBe(null);
  expect(
    await claimWebTurn({ schoolId: schoolIds[0]!, ip: randomUUID(), preview: false, now }),
  ).toBe(null);
});

it("keeps the claims table private to the server", async () => {
  const anon =
    await sql`SELECT has_table_privilege('anon', 'public.web_turn_claims', 'SELECT') AS anon,
    has_table_privilege('authenticated', 'public.web_turn_claims', 'SELECT') AS authed,
    has_function_privilege('anon', 'public.claim_web_turn(uuid, text, boolean, timestamptz, integer, integer, integer)', 'EXECUTE') AS rpc`;
  expect(anon[0]).toEqual({ anon: false, authed: false, rpc: false });
});
