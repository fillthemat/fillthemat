/** Where to go after sign-in: `next` when it stays on this site, else the home page. */
export function returnUrl(next: string | null, origin: string): URL {
  const home = new URL("/", origin);
  if (!next?.startsWith("/") || !URL.canParse(next, origin)) return home;
  // Compare the resolved address: browsers read some paths as another host.
  const url = new URL(next, origin);
  return url.origin === home.origin ? url : home;
}
