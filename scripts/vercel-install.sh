#!/usr/bin/env bash
set -euo pipefail

# Fetch the mutable canary on every build, even when Vercel restores its cache.
# Keep it separate from Vercel's managed production runtime and built-in Bun.
export BUN_INSTALL="$PWD/.vercel/bun-canary"
curl -fsSL https://bun.com/install | bash -s -- canary
export PATH="$BUN_INSTALL/bin:$PATH"

bun --revision
bun install --frozen-lockfile
