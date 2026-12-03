// Server-side loader for evals/cases/linking.csv.
// In a local checkout (web/ inside the repo), reads ../evals/cases/linking.csv directly.
// In standalone/Docker builds where only web/ is present, falls back to the static fixture.
import fs from "node:fs";
import path from "node:path";
import { LINKING_CASES_CSV } from "@/lib/linking-cases-fixture";

export type LinkingSource = "repo" | "fixture";

export function loadLinkingCasesCsv(): { csv: string; source: LinkingSource } {
  const repoCsvPath = path.resolve(process.cwd(), "..", "evals", "cases", "linking.csv");
  try {
    const csv = fs.readFileSync(repoCsvPath, "utf8");
    if (csv.trim().length > 0) {
      return { csv, source: "repo" };
    }
  } catch {
    // Expected inside Docker/Cloud Run where only web/ is in the build context.
  }
  return { csv: LINKING_CASES_CSV, source: "fixture" };
}
