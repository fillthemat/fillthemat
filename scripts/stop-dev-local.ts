import { portFromSiteUrl } from "./local-ports";
import { fail } from "./local-process";

/** Only listeners: browsers and other clients connected to the port must not be stopped. */
async function listenPids(port: number): Promise<number[]> {
  const proc = Bun.spawn(["lsof", "-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], {
    stdout: "pipe",
    stderr: "inherit",
  });
  const output = await new Response(proc.stdout).text();
  return output.split("\n").filter(Boolean).map(Number);
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
if (!siteUrl?.trim()) {
  console.log("Nothing to stop: no local app port configured.");
  process.exit(0);
}

const port = portFromSiteUrl(siteUrl);
if (port === undefined) {
  fail("Invalid NEXT_PUBLIC_SITE_URL in .env.local. Run bun run setup.");
}

const pids = await listenPids(port);
if (pids.length > 0) {
  for (const pid of pids) process.kill(pid, "SIGTERM");
  console.log(`Stopped pid ${pids.join(", ")} on port ${port}`);
} else {
  console.log(`Nothing to stop: no pid listening to ${port}.`);
  process.exit(0);
}
