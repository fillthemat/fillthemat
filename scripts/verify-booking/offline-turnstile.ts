/**
 * Preload for a local `bun run dev` that can't reach Cloudflare: accepts every
 * Turnstile token. Nothing in the app imports it. See
 * `.claude/skills/verify/SKILL.md`.
 */
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const realFetch = globalThis.fetch;

const offlineFetch = async (...args: Parameters<typeof fetch>) => {
  const [input] = args;
  const url = input instanceof Request ? input.url : String(input);
  return url === SITEVERIFY ? Response.json({ success: true }) : realFetch(...args);
};

if (process.env.NODE_ENV !== "production") {
  globalThis.fetch = Object.assign(offlineFetch, realFetch);
}

export {};
