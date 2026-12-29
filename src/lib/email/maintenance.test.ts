import { beforeEach, expect, it, vi } from "vitest";
import { runMaintenance } from "./maintenance";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  update: vi.fn(),
  send: vi.fn(),
  endConversations: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: (name: string) => ({ throwOnError: () => mocks.rpc(name) }),
    from: () => {
      let row: object = { id: "run" };
      const query = {
        insert: () => query,
        update: (values: object) => {
          mocks.update(values);
          row = { ...row, ...values };
          return query;
        },
        eq: () => query,
        select: () => query,
        single: () => query,
        throwOnError: async () => ({ data: row }),
      };
      return query;
    },
  }),
}));
vi.mock("./deliveries", () => ({ runEmailSendOnce: mocks.send }));
vi.mock("@/lib/conversations/conversation-store", () => ({
  endInactiveConversations: mocks.endConversations,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: 2 });
  mocks.send.mockResolvedValue({ sent: 3, retrying: 1, dead: 1 });
  mocks.endConversations.mockResolvedValue(4);
});

it("records a clean run", async () => {
  await expect(runMaintenance()).resolves.toMatchObject({
    result: "success",
    reminder_count: 2,
    weekly_report_count: 2,
    sent_count: 3,
    failed_count: 2,
    ended_conversation_count: 4,
  });
});

it.each(["enqueue_email_reminders", "enqueue_weekly_owner_reports"])(
  "still sends waiting email when %s fails, and reports the failure",
  async (failing) => {
    const error = new Error(`${failing} failed`);
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === failing) throw error;
      return { data: 2 };
    });
    await expect(runMaintenance()).rejects.toBe(error);
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.endConversations).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        result: "error",
        error_summary: error.message,
        sent_count: 3,
        ended_conversation_count: 4,
      }),
    );
  },
);

it("reports every failed step", async () => {
  mocks.rpc.mockRejectedValue(new Error("queue down"));
  mocks.send.mockRejectedValue(new Error("send down"));
  await expect(runMaintenance()).rejects.toThrow("queue down; queue down; send down");
  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({ error_summary: "queue down; queue down; send down" }),
  );
});
