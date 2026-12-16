import { gateway, type LanguageModel } from "ai";
import { hasGatewayToken } from "./gateway-token";

type LanguageModelV4 = Extract<LanguageModel, { specificationVersion: "v4" }>;
type Prompt = Parameters<LanguageModelV4["doGenerate"]>[0]["prompt"];
type StreamPart =
  Awaited<ReturnType<LanguageModelV4["doStream"]>>["stream"] extends ReadableStream<infer Part>
    ? Part
    : never;

function gatewayLanguageModel(): LanguageModelV4 {
  return gateway(process.env.BOOKING_AGENT_MODEL || "anthropic/claude-sonnet-4.6");
}

/**
 * The Gateway model in production or whenever a Gateway token is present.
 * Otherwise (local dev and tests only) a scripted local model, so the real
 * assistant and its tools run without a paid model call.
 */
export function defaultLanguageModel(): LanguageModelV4 {
  if (process.env.NODE_ENV === "production" || hasGatewayToken()) {
    return gatewayLanguageModel();
  }
  return scriptedLocalModel;
}

// Replies naming the active trial offerings listed in the system prompt's
// trial catalog. It never calls a tool, so it never proposes a Booking Intent
// or a Lead Request.
function scriptedStep(prompt: Prompt) {
  const system = prompt.find((message) => message.role === "system")?.content ?? "";
  const catalog = /<trial_catalog>\n([\s\S]*?)\n<\/trial_catalog>/.exec(system)?.[1] ?? "";
  const names = [...catalog.matchAll(/^ {2}name: (.+)$/gm)].map(([, name]) => name);
  const text =
    names.length > 0
      ? `Local scripted reply (no AI Gateway token). Trial offerings: ${names.join(", ")}.`
      : "Local scripted reply (no AI Gateway token). There are no active trial offerings.";
  return { type: "text" as const, text };
}

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

const finishReason = { unified: "stop", raw: undefined } as const;

const scriptedLocalModel: LanguageModelV4 = {
  specificationVersion: "v4",
  provider: "fillthemat",
  modelId: "scripted-local",
  supportedUrls: {},
  async doGenerate({ prompt }) {
    const step = scriptedStep(prompt);
    return {
      content: [step],
      finishReason,
      usage,
      warnings: [],
    };
  },
  async doStream({ prompt }) {
    const step = scriptedStep(prompt);
    const parts: StreamPart[] = [
      { type: "text-start", id: "reply" },
      { type: "text-delta", id: "reply", delta: step.text },
      { type: "text-end", id: "reply" },
      { type: "finish", finishReason, usage },
    ];
    return {
      stream: new ReadableStream({
        start(controller) {
          for (const part of parts) controller.enqueue(part);
          controller.close();
        },
      }),
    };
  },
};
