import { beforeEach, expect, it, vi } from "vitest";
import { loadBookings } from "./queries";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/current-school", () => ({
  requireSchool: async () => ({ school: { id: "school-id" } }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: mocks.from }) }));

const now = new Date("2026-12-26T12:00:00Z");

/** Answers like the Data API: the whole list, or only the range asked for. */
function table(total: number) {
  const rows = Array.from({ length: total }, (_, index) => ({ id: index }));
  let result = rows;
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => query,
    gte: () => query,
    lt: () => query,
    range: (from: number, to: number) => {
      result = rows.slice(from, to + 1);
      return query;
    },
    then: (resolve: (value: unknown) => void) => resolve({ data: result, error: null }),
  };
  return query;
}

beforeEach(() => vi.clearAllMocks());

const ids = async (total: number, filter: string, page: number) => {
  mocks.from.mockReturnValue(table(total));
  const { bookings, hasOlder } = await loadBookings(filter, null, now, page);
  return { ids: bookings.map((row) => Number(row.id)), hasOlder };
};

it.each(["past", "all"])(
  "loads %s bookings 50 at a time without gaps or repeats",
  async (filter) => {
    const first = await ids(101, filter, 1);
    const second = await ids(101, filter, 2);
    const third = await ids(101, filter, 3);
    expect([first.hasOlder, second.hasOlder, third.hasOlder]).toEqual([true, true, false]);
    expect([...first.ids, ...second.ids, ...third.ids]).toEqual(
      Array.from({ length: 101 }, (_, index) => index),
    );
  },
);

it("offers no older page when the last page is exactly full", async () => {
  expect(await ids(100, "past", 2)).toMatchObject({ hasOlder: false });
});

it("keeps every upcoming booking on one page, so the next class is never hidden", async () => {
  const upcoming = await ids(80, "upcoming", 1);
  expect(upcoming.ids).toHaveLength(80);
  expect(upcoming.hasOlder).toBe(false);
});
