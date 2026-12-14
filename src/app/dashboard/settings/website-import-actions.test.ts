import { beforeEach, expect, it, vi } from "vitest";
import { successState } from "./form-state";
import { applyWebsiteImportAction } from "./website-import-actions";

const mocks = vi.hoisted(() => ({
  requireSchool: vi.fn(),
  updateProfileAction: vi.fn(),
  updatePricingAction: vi.fn(),
  updateAgentAction: vi.fn(),
  updateBrandingAction: vi.fn(),
  createOfferingAction: vi.fn(),
  createWindowAction: vi.fn(),
  createFaqAction: vi.fn(),
}));

vi.mock("@/lib/auth/current-school", () => ({ requireSchool: mocks.requireSchool }));
vi.mock("./scan-website", () => ({ scanWebsite: vi.fn() }));
vi.mock("./actions", () => mocks);

const school = {
  name: "Tiger Dojo",
  slug: "tiger-dojo",
  timezone: "America/New_York",
  notification_email: "owner@example.com",
  phone: "555 000 0000",
  website: null,
  address: null,
  city: "Austin",
  country: "US",
  parking_notes: null,
  access_notes: null,
  trial_guidance: null,
  agent_instructions: "Be brief.",
  logo_url: null,
  primary_color: "#111111",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSchool.mockResolvedValue({ user: { id: "owner" }, school });
  for (const action of Object.values(mocks)) {
    if (action !== mocks.requireSchool) action.mockResolvedValue(successState("ok"));
  }
  mocks.createOfferingAction.mockResolvedValue(successState("ok", { id: "offering-id" }));
});

it("saves only ticked values and keeps every other setting as it was", async () => {
  const result = await applyWebsiteImportAction({
    fields: {
      website: "https://tigerdojo.com/",
      welcomeMessage: "Hi!",
      logoUrl: "https://x.com/l.png",
    },
    offerings: [],
    faqs: [],
  });
  expect(result.status).toBe("success");
  expect(mocks.updateProfileAction).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "Tiger Dojo",
      phone: "555 000 0000",
      website: "https://tigerdojo.com/",
      city: "Austin",
    }),
  );
  expect(mocks.updateAgentAction).toHaveBeenCalledWith({
    welcomeMessage: "Hi!",
    agentInstructions: "Be brief.",
  });
  expect(mocks.updateBrandingAction).toHaveBeenCalledWith({
    logoUrl: "https://x.com/l.png",
    primaryColor: "#111111",
  });
  expect(mocks.updatePricingAction).not.toHaveBeenCalled();
});

it("adds trial classes with their weekly times, and reports what failed", async () => {
  mocks.createFaqAction.mockResolvedValue({
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: { answer: "Add the answer your agent may share." },
    values: null,
  });
  const result = await applyWebsiteImportAction({
    fields: {},
    offerings: [
      {
        name: "Kids",
        description: "",
        minimumAge: "5",
        maximumAge: "12",
        attire: "",
        expectations: "",
        classTimes: [{ dayOfWeek: 2, startTime: "17:00", durationMinutes: 45 }],
      },
    ],
    faqs: [{ question: "Uniform?", answer: "" }],
  });
  expect(mocks.updateProfileAction).not.toHaveBeenCalled();
  expect(mocks.createWindowAction).toHaveBeenCalledWith({
    trialOfferingId: "offering-id",
    dayOfWeek: "2",
    startMinute: "17:00",
    durationMinutes: "45",
    capacity: "8",
    label: "",
  });
  expect(result.status).toBe("error");
  expect(result.failures).toEqual(["Question “Uniform?”: Add the answer your agent may share."]);
});
