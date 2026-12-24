/**
 * The URL we report to web analytics. Query strings here can carry sign-in
 * codes and signed booking links, so only campaign (utm_*) tags are kept.
 */
export function analyticsUrl(raw: string): string {
  const url = new URL(raw);
  for (const key of [...url.searchParams.keys()]) {
    if (!key.startsWith("utm_")) url.searchParams.delete(key);
  }
  url.hash = "";
  return url.toString();
}
