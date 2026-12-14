import { unstable_rethrow } from "next/navigation";
import { type ScanResult, scanSchoolWebsite } from "@/lib/website-import/scan";

/** Scans for a signed-in owner; used by Settings and by onboarding before the school exists. */
export async function scanWebsite(url: string, userId: string): Promise<ScanResult> {
  try {
    return await scanSchoolWebsite(String(url).slice(0, 2048), { userId });
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      JSON.stringify({
        event: "website_import_scan_failed",
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    return { status: "error", code: "unreachable" };
  }
}
