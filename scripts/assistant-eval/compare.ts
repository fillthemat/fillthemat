import { z } from "zod";

export const reportSchema = z.object({
  model: z.string(),
  judgeModel: z.string(),
  judgeHash: z.string(),
  datasetHash: z.string(),
  runName: z.string(),
  experimentId: z.string(),
  cases: z.array(
    z.object({
      caseId: z.string(),
      scores: z.array(
        z.object({
          name: z.string(),
          value: z.number().min(0).max(1),
          comment: z.string().optional(),
        }),
      ),
    }),
  ),
});
export type RunReport = z.infer<typeof reportSchema>;

function hasDuplicateCases(report: RunReport): boolean {
  return new Set(report.cases.map((row) => row.caseId)).size !== report.cases.length;
}
export function requireCompleteBaseline(
  report: RunReport,
  required: { caseId: string; scores: string[] }[],
): void {
  if (report.cases.length !== required.length || hasDuplicateCases(report))
    throw new Error("Incomplete/duplicate baseline case set");
  for (const item of required) {
    const actual = report.cases.find((row) => row.caseId === item.caseId);
    if (!actual || item.scores.some((name) => !actual.scores.some((score) => score.name === name)))
      throw new Error(`Incomplete baseline: ${item.caseId}`);
  }
}
export type Regression = {
  caseId: string;
  metric: string;
  baseline: number;
  candidate: number | null;
};

export function compareRuns(baseline: RunReport, candidate: RunReport): Regression[] {
  for (const report of [baseline, candidate]) {
    if (hasDuplicateCases(report)) throw new Error("Duplicate case ID");
  }
  for (const field of ["model", "judgeModel", "judgeHash", "datasetHash"] as const) {
    if (baseline[field] !== candidate[field]) throw new Error(`Cannot compare different ${field}`);
  }
  return baseline.cases.flatMap((oldCase) =>
    oldCase.scores.flatMap((score) => {
      const value =
        candidate.cases
          .find((row) => row.caseId === oldCase.caseId)
          ?.scores.find((row) => row.name === score.name)?.value ?? null;
      return value === null || value < score.value
        ? [
            {
              caseId: oldCase.caseId,
              metric: score.name,
              baseline: score.value,
              candidate: value,
            },
          ]
        : [];
    }),
  );
}

/**
 * Model replies vary between runs even at temperature zero, so one run can
 * fail a good change. With several candidate runs, a regression counts only
 * when most of them show it; the first run's values are reported.
 */
export function confirmedRegressions(baseline: RunReport, candidates: RunReport[]): Regression[] {
  if (candidates.length === 0) throw new Error("No candidate runs");
  const runs = candidates.map((candidate) => compareRuns(baseline, candidate));
  const key = (row: Regression) => `${row.caseId}\u0000${row.metric}`;
  return runs[0]!.filter(
    (row) =>
      runs.filter((run) => run.some((other) => key(other) === key(row))).length * 2 >
      candidates.length,
  );
}
