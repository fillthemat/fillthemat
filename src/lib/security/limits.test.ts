import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  emailBookingQuotaExceeded,
  recipientQuotaExceeded,
  WHATSAPP_CAP_NOTICE_KEY_PREFIX,
  whatsappCapNoticeSentToday,
  whatsappOutboundQuotaExceeded,
} from "./limits";

const client = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  gte: vi.fn(),
  like: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => client }));

beforeEach(() => {
  vi.resetAllMocks();
  client.from.mockReturnValue(client);
  client.select.mockReturnValue(client);
  client.eq.mockReturnValue(client);
});

describe.each([
  [emailBookingQuotaExceeded, "bookings", "contact_email_snapshot", 6],
  [recipientQuotaExceeded, "email_deliveries", "recipient", 12],
  [whatsappOutboundQuotaExceeded, "whatsapp_deliveries", "recipient_wa_id", 12],
] as const)("%s", (check, table, column, threshold) => {
  it.each([0, threshold - 1, threshold, threshold + 1])(
    "checks the exact count %i within the school, recipient and rolling day",
    async (count) => {
      client.gte.mockResolvedValue({ count, error: null });
      expect(await check("school", "recipient", new Date("2026-11-07T12:34:56Z"))).toBe(
        count >= threshold,
      );
      expect(client.from).toHaveBeenCalledWith(table);
      expect(client.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
      expect(client.eq.mock.calls).toEqual([
        ["school_id", "school"],
        [column, "recipient"],
      ]);
      expect(client.gte).toHaveBeenCalledWith("created_at", "2026-11-06T12:34:56.000Z");
    },
  );

  it("propagates database failures rather than allowing activity", async () => {
    const error = { code: "08006", message: "unavailable" };
    client.gte.mockResolvedValue({ count: null, error });
    await expect(check("school", "recipient")).rejects.toBe(error);
  });
});

describe("whatsappCapNoticeSentToday", () => {
  beforeEach(() => client.gte.mockReturnValue(client));

  it.each([
    [0, false],
    [1, true],
    [2, true],
  ])("with %i cap notices in the rolling day returns %s", async (count, sent) => {
    client.like.mockResolvedValue({ count, error: null });
    expect(
      await whatsappCapNoticeSentToday("school", "15550000001", new Date("2026-11-07T12:34:56Z")),
    ).toBe(sent);
    expect(client.from).toHaveBeenCalledWith("whatsapp_deliveries");
    expect(client.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(client.eq.mock.calls).toEqual([
      ["school_id", "school"],
      ["recipient_wa_id", "15550000001"],
    ]);
    expect(client.gte).toHaveBeenCalledWith("created_at", "2026-11-06T12:34:56.000Z");
    expect(client.like).toHaveBeenCalledWith(
      "provider_idempotency_key",
      `${WHATSAPP_CAP_NOTICE_KEY_PREFIX}%`,
    );
  });

  it("propagates database failures rather than skipping the notice silently", async () => {
    const error = { code: "08006", message: "unavailable" };
    client.like.mockResolvedValue({ count: null, error });
    await expect(whatsappCapNoticeSentToday("school", "15550000001")).rejects.toBe(error);
  });
});
