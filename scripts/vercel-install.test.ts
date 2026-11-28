import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import config from "../vercel.json";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function fixture() {
  const directory = mkdtempSync(join(tmpdir(), "fillthemat bun canary "));
  directories.push(directory);
  const bin = join(directory, "bin");
  mkdirSync(bin);
  const calls = join(directory, "calls");
  const installer = join(directory, "installer");
  const fakeBun = join(directory, "fake-bun");
  writeFileSync(
    join(bin, "curl"),
    '#!/bin/sh\n[ "${CURL_EXIT:-0}" = 0 ] || exit "$CURL_EXIT"\ncat "$FAKE_INSTALLER"\n',
    { mode: 0o755 },
  );
  writeFileSync(
    installer,
    [
      'printf "download %s\\n" "$*" >> "$BUN_CALLS"',
      'mkdir -p "$BUN_INSTALL/bin"',
      'cp "$FAKE_BUN" "$BUN_INSTALL/bin/bun"',
    ].join("\n"),
  );
  writeFileSync(
    fakeBun,
    [
      "#!/bin/sh",
      'printf "bun %s\\n" "$*" >> "$BUN_CALLS"',
      'if [ "$1" = install ]; then exit "${INSTALL_EXIT:-0}"; fi',
    ].join("\n"),
    { mode: 0o755 },
  );
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    BUN_CALLS: calls,
    FAKE_BUN: fakeBun,
    FAKE_INSTALLER: installer,
  };
  const install = (extraEnv = {}) =>
    spawnSync("/bin/bash", [resolve("scripts/vercel-install.sh")], {
      cwd: directory,
      env: { ...env, ...extraEnv },
      encoding: "utf8",
      timeout: 5_000,
    });
  return { directory, calls, env, install };
}

it("uses the same canary for frozen dependency installation and the build", () => {
  const { directory, calls, env, install } = fixture();
  expect(install().status).toBe(0);
  const build = spawnSync("/bin/sh", ["-c", config.buildCommand], {
    cwd: directory,
    env,
    encoding: "utf8",
    timeout: 5_000,
  });
  expect(build.status).toBe(0);
  expect(readFileSync(calls, "utf8")).toBe(
    "download canary\nbun --revision\nbun install --frozen-lockfile\nbun run build:vercel\n",
  );
  expect(config.installCommand).toBe("bash scripts/vercel-install.sh");
  expect(config.bunVersion).toBe("1.4.x");
});

it("refreshes canary even when a previous binary is cached", () => {
  const { calls, install } = fixture();
  expect(install().status).toBe(0);
  expect(install().status).toBe(0);
  expect(readFileSync(calls, "utf8").match(/download canary/g)).toHaveLength(2);
});

it("fails instead of falling back to a cached canary when the download fails", () => {
  const { calls, install } = fixture();
  expect(install().status).toBe(0);
  const previousCalls = readFileSync(calls, "utf8");
  expect(install({ CURL_EXIT: "22" }).status).toBe(22);
  expect(readFileSync(calls, "utf8")).toBe(previousCalls);
});

it("propagates a frozen dependency installation failure", () => {
  const { install } = fixture();
  expect(install({ INSTALL_EXIT: "1" }).status).toBe(1);
});
