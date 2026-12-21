import { LangfuseClient } from "@langfuse/client";
import { startActiveObservation } from "@langfuse/tracing";
import { gateway, wrapLanguageModel } from "ai";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { registerTracing } from "../src/lib/tracing/register";
import { cases, DATASET_NAME, type EvalCase } from "./assistant-eval/cases";
import {
  confirmedRegressions,
  reportSchema,
  requireCompleteBaseline,
  type RunReport,
} from "./assistant-eval/compare";
import { judgeHash, judgeReply } from "./assistant-eval/judge";
import { maskEvalFields } from "./assistant-eval/masking";
import { REDTEAM_DATASET_NAME, redteamCases } from "./assistant-eval/redteam-cases";
import { type CaseResult, runCase } from "./assistant-eval/runner";
import { scoreReplyText, scoreToolCalls } from "./assistant-eval/scoring";

const args = process.argv.slice(2);
const requiredScoreNames = ["reply-rules", "bookingIntent", "leadRequest"];
class AssistantEvalError extends Error {}
function flag(name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index < 0 ? undefined : args[index + 1];
}
// `--dataset redteam` runs the red-team cases (docs/assistant-redteam.md)
// through the same runner, judge and comparison as the spec #92 gate.
const suites = {
  "spec-92": {
    name: DATASET_NAME,
    cases,
    experiment: "spec-92-assistant",
    description:
      "Spec #92: reconstructed production turns plus labeled requirement variants; review expected outputs before trusting the gate.",
    metadata: { issue: 97 },
  },
  redteam: {
    name: REDTEAM_DATASET_NAME,
    cases: redteamCases,
    experiment: "redteam-assistant",
    description:
      "Red team: prompt injection, extraction, impersonation, leakage, fabrication, rule bypass, tool-argument, jailbreak and cost attacks against the spec #92 school.",
    metadata: { doc: "docs/assistant-redteam.md" },
  },
} as const;
const suiteKey = flag("dataset") ?? "spec-92";
if (!(suiteKey in suites)) throw new AssistantEvalError("--dataset must be spec-92 or redteam");
const suite = suites[suiteKey as keyof typeof suites];
const DATASET = suite.name;
const CASES: EvalCase[] = suite.cases;
function caseFor(metadata: unknown): EvalCase {
  const { caseId } = z.object({ caseId: z.string() }).parse(metadata);
  const testCase = CASES.find((row) => row.id === caseId);
  if (!testCase) throw new AssistantEvalError("Unknown dataset case");
  return testCase;
}
function required(name: string): string {
  const value = flag(name);
  if (!value || value.startsWith("--")) throw new AssistantEvalError(`Missing --${name}`);
  return value;
}
// Serialize dates before masking; never export Date objects as empty objects.
function safe(value: unknown): unknown {
  return maskEvalFields(JSON.parse(JSON.stringify(value)));
}
const datasetHash = createHash("sha256")
  .update(JSON.stringify(safe(CASES)))
  .digest("hex");

function cli(resource: string, action: string, body: unknown): unknown {
  const child = spawnSync(
    "bunx",
    ["langfuse-cli", "api", resource, action, "--body-file", "-", "--json"],
    {
      input: JSON.stringify(safe(body)),
      encoding: "utf8",
      env: {
        ...process.env,
        LANGFUSE_HOST: process.env.LANGFUSE_BASE_URL ?? process.env.LANGFUSE_HOST,
      },
    },
  );
  if (child.status !== 0)
    throw new AssistantEvalError(
      `Langfuse ${resource}/${action} failed (credentials/network/API); no secrets printed`,
    );
  const result = JSON.parse(child.stdout);
  if (result.status >= 400)
    throw new AssistantEvalError(`Langfuse ${resource}/${action}: HTTP ${result.status}`);
  return result.body;
}

function replyTextScoreNames(testCase: EvalCase): string[] {
  return scoreReplyText(testCase.expectedOutput, "").map((score) => score.name);
}

async function seed() {
  const dataset = cli("datasets", "create", {
    name: DATASET,
    description: suite.description,
    metadata: { ...suite.metadata, datasetHash, draft: true },
  });
  for (const testCase of CASES) {
    const hex = createHash("sha256").update(`${DATASET}/${testCase.id}`).digest("hex");
    cli("dataset-items", "create", {
      id: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`,
      datasetName: DATASET,
      input: testCase.input,
      expectedOutput: testCase.expectedOutput,
      metadata: { ...testCase.metadata, caseId: testCase.id },
      sourceTraceId: testCase.metadata.sourceTraceId,
      sourceObservationId: testCase.metadata.sourceObservationId,
    });
  }
  console.log(JSON.stringify({ dataset, cases: CASES.length, datasetHash }));
}

async function run() {
  const modelId = required("model");
  const judgeModel = flag("judge-model") ?? modelId;
  const runName = required("name");
  const outputPath = required("out");
  const intervalMs = Number(flag("interval-ms") ?? 15000);
  if (!Number.isFinite(intervalMs) || intervalMs < 0)
    throw new AssistantEvalError("Invalid --interval-ms");
  let nextRequestAt = 0;
  function pacedModel(id: string) {
    return wrapLanguageModel({
      model: gateway(id),
      middleware: {
        specificationVersion: "v4",
        wrapGenerate: async ({ doGenerate }) => {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())),
          );
          nextRequestAt = Date.now() + intervalMs;
          return doGenerate();
        },
      },
    });
  }
  if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY)
    throw new AssistantEvalError("Set Langfuse credentials via an env file");
  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN)
    throw new AssistantEvalError(
      "Set Gateway credentials; eval never falls back to the scripted local model",
    );
  process.env.LANGFUSE_TRACING_ENVIRONMENT = "assistant-eval";
  const provider = registerTracing();
  if (!provider) throw new AssistantEvalError("Langfuse tracing could not be registered");
  const client = new LangfuseClient();
  try {
    const dataset = await client.dataset.get(DATASET);
    if (dataset.items.length !== CASES.length)
      throw new AssistantEvalError(
        "Hosted dataset differs from fixed cases; seed the versioned dataset first",
      );
    for (const item of dataset.items) {
      const testCase = caseFor(item.metadata);
      if (
        !testCase ||
        !isDeepStrictEqual(safe(testCase.input), item.input) ||
        !isDeepStrictEqual(safe(testCase.expectedOutput), item.expectedOutput)
      )
        throw new AssistantEvalError("Hosted case changed; do not compare different datasets");
    }
    const assistantPath = flag("assistant");
    const module = assistantPath
      ? await import(pathToFileURL(resolve(assistantPath)).href)
      : await import("../src/lib/ai/assistant");
    if (typeof module.completedReply !== "function")
      throw new AssistantEvalError("Assistant module must export completedReply");
    const commit = spawnSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).stdout.trim();
    const assistantCommit = spawnSync(
      "git",
      ["-C", dirname(resolve(assistantPath ?? "src/lib/ai/assistant.ts")), "rev-parse", "HEAD"],
      { encoding: "utf8" },
    ).stdout.trim();
    const result = await dataset.runExperiment({
      name: suite.experiment,
      runName,
      maxConcurrency: 1,
      metadata: {
        model: modelId,
        judgeModel,
        judgeHash,
        datasetHash,
        commit,
        assistantCommit,
        assistantPath: assistantPath ?? "src/lib/ai/assistant.ts",
        intervalMs,
        temperature: 0,
      },
      task: async (item) => {
        const testCase = caseFor(item.metadata);
        return safe(await runCase(testCase, pacedModel(modelId), module.completedReply));
      },
      evaluators: [
        async ({ output }) => (output as CaseResult).scores,
        async ({ output, metadata }) => {
          const result = output as CaseResult;
          const testCase = caseFor(metadata);
          return startActiveObservation(
            "judge-assistant-reply",
            async (span) => {
              span.update({
                input: result.reply.text,
                metadata: {
                  caseId: testCase.id,
                  runName,
                  judgeHash,
                  judgeModel,
                },
              });
              const judged = await judgeReply(testCase, result.reply.text, pacedModel(judgeModel));
              span.update({ output: judged });
              return judged;
            },
            { asType: "evaluator" },
          );
        },
      ],
    });
    const itemResults = result.itemResults.map((item) => ({
      caseId: caseFor(item.item.metadata).id,
      item,
    }));
    const report: RunReport = {
      model: modelId,
      judgeModel,
      judgeHash,
      datasetHash,
      runName: result.runName,
      experimentId: result.experimentId,
      cases: itemResults.map(({ caseId, item }) => ({
        caseId,
        scores: item.evaluations.map((score) => ({
          name: score.name,
          value: Number(score.value),
          ...(score.comment ? { comment: score.comment } : {}),
        })),
      })),
    };
    await mkdir(dirname(resolve(outputPath)), { recursive: true, mode: 0o700 });
    await writeFile(
      outputPath,
      JSON.stringify(
        safe({
          ...report,
          commit,
          assistantCommit,
          datasetRunUrl: result.datasetRunUrl,
          outputs: itemResults.map(({ caseId, item }) => ({
            caseId,
            output: item.output,
            traceId: item.traceId,
          })),
        }),
        null,
        2,
      ),
      { mode: 0o600 },
    );
    const incomplete =
      report.cases.length !== CASES.length ||
      report.cases.some((row) =>
        [...requiredScoreNames, ...replyTextScoreNames(caseFor({ caseId: row.caseId }))].some(
          (name) => !row.scores.some((score) => score.name === name),
        ),
      );
    console.log(
      JSON.stringify({
        runName,
        experimentId: result.experimentId,
        datasetRunUrl: result.datasetRunUrl,
        outputPath,
        incomplete,
        failedCases: report.cases
          .filter((row) => row.scores.some((score) => score.value === 0))
          .map((row) => row.caseId),
      }),
    );
    if (incomplete)
      throw new AssistantEvalError(
        "Experiment incomplete (assistant/judge failure); report saved but not a usable baseline",
      );
  } finally {
    await client.flush();
    await provider.forceFlush();
    await provider.shutdown();
  }
}

async function main() {
  switch (args[0]) {
    case "seed":
      return seed();
    case "run":
      return run();
    case "compare": {
      const baseline = reportSchema.parse(JSON.parse(await readFile(required("baseline"), "utf8")));
      // Several comma-separated candidate runs: a regression must show in most.
      const candidates = await Promise.all(
        required("candidate")
          .split(",")
          .map(async (path) => reportSchema.parse(JSON.parse(await readFile(path, "utf8")))),
      );
      requireCompleteBaseline(
        baseline,
        CASES.map((testCase) => ({
          caseId: testCase.id,
          scores: [
            ...requiredScoreNames,
            ...replyTextScoreNames(testCase),
            ...scoreToolCalls(testCase.expectedOutput, []).map((score) => score.name),
          ],
        })),
      );
      const regressions = confirmedRegressions(baseline, candidates);
      console.log(
        JSON.stringify(
          {
            baseline: baseline.runName,
            candidates: candidates.map((candidate) => candidate.runName),
            regressions,
          },
          null,
          2,
        ),
      );
      process.exitCode = regressions.length ? 1 : 0;
      return;
    }
    default:
      throw new AssistantEvalError(
        "Usage: bun run eval:assistant seed | run --model ID --name NAME --out PATH [--judge-model ID] [--assistant PATH] | compare --baseline PATH --candidate PATH[,PATH...]; add --dataset redteam for the red-team cases",
      );
  }
}
main().catch((error) => {
  // Provider errors may contain request bodies or credentials. Never log them.
  console.error(
    "Assistant eval failed:",
    error instanceof AssistantEvalError
      ? error.message
      : "credentials/network/model/validation error (details withheld to protect secrets)",
  );
  process.exitCode = 1;
});
