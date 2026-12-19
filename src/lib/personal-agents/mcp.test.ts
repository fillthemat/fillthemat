import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMcpHandler, MCP_TOOLS, type McpDependencies } from "./mcp";

vi.mock("server-only", () => ({}));

const offeringId = "11111111-1111-4111-8111-111111111111";

function dependencies(overrides: Partial<McpDependencies> = {}) {
  return {
    searchSchools: vi.fn().mockResolvedValue([{ slug: "tiger-dojo", name: "Tiger Dojo" }]),
    getSchoolDetails: vi.fn().mockResolvedValue({ ok: true, school: { slug: "tiger-dojo" } }),
    listTrialOfferings: vi
      .fn()
      .mockResolvedValue({ ok: true, school: { slug: "tiger-dojo" }, offerings: [] }),
    listTrialSlots: vi.fn().mockResolvedValue({
      ok: true,
      school: { slug: "tiger-dojo" },
      offering: { id: offeringId, name: "Adult BJJ" },
      slots: [],
    }),
    createBookingLink: vi.fn().mockResolvedValue({
      ok: true,
      confirmationUrl: "https://fillthemat.test/s/tiger-dojo?link=x#book",
      bookingCreated: false,
    }),
    rateLimit: vi.fn().mockReturnValue({ ok: true, remaining: 10, resetAt: 0 }),
    siteUrl: () => "https://fillthemat.test",
    logFailure: vi.fn(),
    ...overrides,
  } satisfies McpDependencies;
}

let deps: ReturnType<typeof dependencies>;
let handler: (request: Request) => Promise<Response>;

beforeEach(() => {
  deps = dependencies();
  handler = createMcpHandler(deps);
});

function post(body: unknown, headers: Record<string, string> = {}) {
  return handler(
    new Request("https://fillthemat.test/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function call(name: string, args: unknown, id = 1) {
  return post({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
}

async function json(response: Response) {
  return (await response.json()) as {
    id: unknown;
    result?: {
      isError?: boolean;
      structuredContent?: Record<string, unknown>;
      content?: { type: string; text: string }[];
      tools?: { name: string; inputSchema: Record<string, unknown>; annotations: unknown }[];
      protocolVersion?: string;
      instructions?: string;
    };
    error?: { code: number; message: string; data?: unknown };
  };
}

describe("MCP lifecycle", () => {
  it("initializes statelessly, negotiating a supported protocol version", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t" } },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("mcp-session-id")).toBeNull();
    const body = await json(response);
    expect(body.result).toMatchObject({
      protocolVersion: "2025-06-18",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "fillthemat" },
    });
    expect(body.result?.instructions).toMatch(/cannot book/);

    const unknown = await json(
      await post({
        jsonrpc: "2.0",
        id: 2,
        method: "initialize",
        params: { protocolVersion: "1999-01-01" },
      }),
    );
    expect(unknown.result?.protocolVersion).toBe("2025-11-25");
  });

  it("accepts notifications and client responses with 202 and no body", async () => {
    for (const body of [
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 9, result: {} },
    ]) {
      const response = await post(body);
      expect(response.status).toBe(202);
      expect(await response.text()).toBe("");
    }
  });

  it("answers ping and refuses unknown methods", async () => {
    expect((await json(await post({ jsonrpc: "2.0", id: 1, method: "ping" }))).result).toEqual({});
    expect(
      (await json(await post({ jsonrpc: "2.0", id: 2, method: "resources/list" }))).error?.code,
    ).toBe(-32601);
  });

  it.each([
    ["malformed JSON", "{", -32700],
    ["a batch", [{ jsonrpc: "2.0", id: 1, method: "ping" }], -32600],
    ["a non-JSON-RPC body", { hello: "world" }, -32600],
  ])("refuses %s with 400", async (_label, body, code) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await json(response)).error?.code).toBe(code);
  });

  it("refuses unsupported protocol versions and lists the supported ones", async () => {
    const response = await post(
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { "mcp-protocol-version": "2099-01-01" },
    );
    expect(response.status).toBe(400);
    expect((await json(response)).error?.data).toMatchObject({
      supported: ["2025-11-25", "2025-06-18", "2025-03-26"],
    });
  });

  it("refuses browser requests from other origins (DNS rebinding, cross-site use)", async () => {
    const foreign = await post(
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { origin: "https://evil.example" },
    );
    expect(foreign.status).toBe(403);
    const same = await post(
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { origin: "https://fillthemat.test" },
    );
    expect(same.status).toBe(200);
  });

  it("refuses oversized requests before reading them", async () => {
    const response = await post(
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { "content-length": "100000" },
    );
    expect(response.status).toBe(413);
  });
});

describe("MCP tools", () => {
  it("lists read-only tools with JSON input schemas that forbid extra fields", async () => {
    const body = await json(await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
    const tools = body.result?.tools ?? [];
    expect(tools.map((tool) => tool.name)).toEqual([
      "search_schools",
      "get_school",
      "list_trial_offerings",
      "list_trial_slots",
      "create_booking_confirmation_link",
    ]);
    for (const tool of tools) {
      expect(tool.inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      expect(tool.inputSchema).not.toHaveProperty("$schema");
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    }
    const link = tools.find((tool) => tool.name === "create_booking_confirmation_link");
    expect(Object.keys(link?.inputSchema.properties as object).sort()).toEqual([
      "offeringId",
      "participantAge",
      "school",
      "slotId",
    ]);
    expect(
      MCP_TOOLS.find((tool) => tool.name === "create_booking_confirmation_link")?.description,
    ).toMatch(/^Does NOT book/);
  });

  it("runs each read tool against the public catalog", async () => {
    await call("search_schools", { city: "Austin", discipline: "BJJ" });
    expect(deps.searchSchools).toHaveBeenCalledWith({
      city: "Austin",
      discipline: "BJJ",
      limit: 20,
      offset: 0,
    });
    await call("get_school", { school: "tiger-dojo" });
    expect(deps.getSchoolDetails).toHaveBeenCalledWith("tiger-dojo");
    await call("list_trial_offerings", { school: "tiger-dojo" });
    expect(deps.listTrialOfferings).toHaveBeenCalledWith("tiger-dojo");
    const slots = await json(
      await call("list_trial_slots", { school: "tiger-dojo", offeringId, participantAge: 30 }),
    );
    expect(deps.listTrialSlots).toHaveBeenCalledWith({
      school: "tiger-dojo",
      offeringId,
      participantAge: 30,
    });
    expect(slots.result?.structuredContent).toMatchObject({ offering: { name: "Adult BJJ" } });
    expect(JSON.parse(slots.result?.content?.[0]?.text ?? "{}")).toEqual(
      slots.result?.structuredContent,
    );
  });

  it("returns tool failures as tool errors the agent can read", async () => {
    deps.getSchoolDetails.mockResolvedValue({ ok: false, code: "not_found" });
    const body = await json(await call("get_school", { school: "draft-dojo" }));
    expect(body.result).toMatchObject({
      isError: true,
      structuredContent: { error: "not_found" },
    });
  });

  it("refuses unknown tools", async () => {
    const body = await json(await call("book_trial", { school: "tiger-dojo" }));
    expect(body.error?.code).toBe(-32602);
  });

  it("logs unexpected errors without leaking them", async () => {
    deps.searchSchools.mockRejectedValue(new Error("connection string postgres://secret"));
    const response = await call("search_schools", {});
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain("secret");
    expect(deps.logFailure).toHaveBeenCalledWith(
      expect.objectContaining({ event: "request.failed", route: "/api/mcp" }),
    );
    expect(JSON.stringify(deps.logFailure.mock.calls)).not.toContain("secret");
  });
});

describe("booking confirmation tool (adversarial)", () => {
  const valid = { school: "tiger-dojo", offeringId, slotId: "c2xvdA" };

  it("only ever returns a link, never a booking", async () => {
    const body = await json(await call("create_booking_confirmation_link", valid));
    expect(body.result?.structuredContent).toMatchObject({ bookingCreated: false });
    expect(body.result?.structuredContent).not.toHaveProperty("ok");
    expect(deps.createBookingLink).toHaveBeenCalledWith(valid);
  });

  it.each([
    ["contact email", { email: "victim@example.com" }],
    ["contact phone", { phone: "+15555550100" }],
    ["a contact object", { contact: { name: "Pat", email: "p@example.com", phone: "5555550100" } }],
    ["a CAPTCHA token", { turnstileToken: "forged" }],
    ["an idempotency key", { idempotencyKey: "00000000-0000-4000-8000-000000000000" }],
    ["a confirmation flag", { confirmed: true }],
    ["owner preview", { preview: true }],
  ])("refuses a prompt-injected call carrying %s", async (_label, extra) => {
    const body = await json(await call("create_booking_confirmation_link", { ...valid, ...extra }));
    expect(body.result).toMatchObject({
      isError: true,
      structuredContent: { error: "invalid_arguments" },
    });
    expect(deps.createBookingLink).not.toHaveBeenCalled();
  });

  it.each([
    ["a bad slug", { ...valid, school: "../a" }],
    ["a non-UUID offering", { ...valid, offeringId: "1 OR 1=1" }],
    ["an impossible age", { ...valid, participantAge: 140 }],
    ["an oversized slot ID", { ...valid, slotId: "x".repeat(201) }],
  ])("refuses %s", async (_label, args) => {
    const body = await json(await call("create_booking_confirmation_link", args));
    expect(body.result?.isError).toBe(true);
    expect(deps.createBookingLink).not.toHaveBeenCalled();
  });

  it("passes refusals such as a full class through as tool errors", async () => {
    deps.createBookingLink.mockResolvedValue({ ok: false, code: "slot_unavailable" });
    const body = await json(await call("create_booking_confirmation_link", valid));
    expect(body.result).toMatchObject({
      isError: true,
      structuredContent: { error: "slot_unavailable" },
    });
  });

  it("applies the stricter link limit on top of the read limit", async () => {
    deps.rateLimit.mockImplementation((_request, policy) =>
      policy.name === "booking-link"
        ? { ok: false, retryAfterSeconds: 30, resetAt: 0 }
        : { ok: true, remaining: 1, resetAt: 0 },
    );
    const limited = await call("create_booking_confirmation_link", valid);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("30");
    expect(deps.createBookingLink).not.toHaveBeenCalled();
    expect((await call("get_school", { school: "tiger-dojo" })).status).toBe(200);
  });

  it("rate limits every method once the read limit is spent", async () => {
    deps.rateLimit.mockReturnValue({ ok: false, retryAfterSeconds: 5, resetAt: 0 });
    const response = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(response.status).toBe(429);
    expect((await json(response)).error?.message).toBe("rate_limited");
  });
});
