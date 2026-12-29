import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const dependencies = vi.hoisted(() => ({
  attemptPendingForLead: vi.fn(),
  createLead: vi.fn(),
  ownerLeadQuotaExceeded: vi.fn(),
  getPublicSchoolBySlug: vi.fn(),
  verifyTurnstile: vi.fn(),
}));
vi.mock("server-only", () => ({}));
const afterResponse = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => void afterResponse.push(task),
}));
vi.mock("@/lib/email/deliveries", () => ({
  attemptPendingForLead: dependencies.attemptPendingForLead,
}));
vi.mock("@/lib/leads/create-lead", () => ({
  createLead: dependencies.createLead,
  ownerLeadQuotaExceeded: dependencies.ownerLeadQuotaExceeded,
}));
vi.mock("@/lib/schools/public", () => ({
  getPublicSchoolBySlug: dependencies.getPublicSchoolBySlug,
}));
vi.mock("@/lib/security/turnstile", () => ({ verifyTurnstile: dependencies.verifyTurnstile }));

const lead = {
  schoolSlug: "tiger-dojo",
  contact: { name: "Pat", email: "pat@example.com", phone: "555-0107" },
  participantName: "",
  statedNeed: "",
  turnstileToken: "token",
  landingSessionToken: "session",
};

function post(body: string) {
  return POST(new Request("http://localhost/api/leads", { method: "POST", body }));
}

async function finishResponse() {
  await Promise.all(afterResponse.splice(0).map((task) => task()));
}

beforeEach(() => {
  vi.resetAllMocks();
  afterResponse.length = 0;
  dependencies.getPublicSchoolBySlug.mockResolvedValue({ id: "school-id" });
  dependencies.verifyTurnstile.mockResolvedValue(true);
  dependencies.ownerLeadQuotaExceeded.mockResolvedValue(false);
  dependencies.createLead.mockResolvedValue({ id: "lead-id" });
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("refuses malformed JSON as invalid", async () => {
  const response = await post("{not json");
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "invalid" });
  expect(dependencies.createLead).not.toHaveBeenCalled();
});

it("answers a saved lead before trying the owner email, and logs a failed attempt", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  dependencies.attemptPendingForLead.mockRejectedValue(new Error("email_down"));

  const response = await post(JSON.stringify(lead));

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true, leadId: "lead-id" });
  expect(dependencies.attemptPendingForLead).not.toHaveBeenCalled();

  await finishResponse();
  expect(dependencies.attemptPendingForLead).toHaveBeenCalledWith("lead-id");
  expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual({
    event: "web_lead_email_attempt_failed",
    leadId: "lead-id",
    schoolId: "school-id",
    error: "email_down",
  });
});

it("still fails when the lead itself is not saved", async () => {
  dependencies.createLead.mockRejectedValue(new Error("database_down"));
  await expect(post(JSON.stringify(lead))).rejects.toThrow("database_down");
  await finishResponse();
  expect(dependencies.attemptPendingForLead).not.toHaveBeenCalled();
});
