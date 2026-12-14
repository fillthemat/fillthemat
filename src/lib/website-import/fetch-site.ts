import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { Fetcher } from "@/lib/fetcher";
import { type ParsedPage, parsePage } from "./html";

export const MAX_PAGES = 6;
const MAX_PAGE_BYTES = 1_500_000;
const MAX_REDIRECTS = 4;
const PAGE_TIMEOUT_MS = 8_000;

/** Links whose URL or text suggests school facts, highest value first. */
const USEFUL_LINK =
  /schedule|timetable|class|program|pricing|price|rates|membership|tuition|fees|faq|question|contact|location|about|kids|adult|trial|free/i;

export type FetchSiteFailure = "invalid_url" | "blocked_address" | "unreachable" | "not_html";

export class FetchSiteError extends Error {
  constructor(readonly code: FetchSiteFailure) {
    super(code);
  }
}

export type Lookup = (hostname: string) => Promise<{ address: string }[]>;

const defaultLookup: Lookup = (hostname) => dnsLookup(hostname, { all: true });

/** Accepts what an owner types, e.g. `tigerdojo.com`, and returns an http(s) URL. */
export function normalizeSiteUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048 || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== "80" && url.port !== "443") return null;
    if (!url.hostname.includes(".") && isIP(url.hostname) === 0) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

/** True for addresses on the public internet; private, loopback and link-local are refused. */
export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped) return isPublicAddress(mapped);
  if (isIP(address) === 4) {
    const [a = 0, b = 0] = address.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (isIP(address) === 6) {
    const lower = address.toLowerCase();
    if (lower === "::" || lower === "::1") return false;
    return !/^(f[cd]|fe[89ab]|ff)/.test(lower);
  }
  return false;
}

async function assertPublicHost(url: URL, lookup: Lookup) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/(^|\.)(localhost|local|internal)$/i.test(host)) throw new FetchSiteError("blocked_address");
  let addresses: { address: string }[];
  try {
    addresses = isIP(host) ? [{ address: host }] : await lookup(host);
  } catch {
    throw new FetchSiteError("unreachable");
  }
  if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
    throw new FetchSiteError("blocked_address");
  }
}

async function readCapped(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_PAGE_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_PAGE_BYTES));
}

/** Fetches one HTML page, re-checking the address on every redirect hop. */
async function fetchPage(start: URL, fetcher: Fetcher, lookup: Lookup): Promise<ParsedPage> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url, lookup);
    let response: Response;
    try {
      response = await fetcher(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        headers: {
          accept: "text/html,application/xhtml+xml",
          "user-agent": "Mozilla/5.0 (compatible; FillthematSettingsImport/1.0)",
        },
      });
    } catch {
      throw new FetchSiteError("unreachable");
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      const next = normalizeSiteUrl(new URL(location, url).toString());
      if (!next) throw new FetchSiteError("unreachable");
      url = next;
      continue;
    }
    if (!response.ok) throw new FetchSiteError("unreachable");
    const type = response.headers.get("content-type") ?? "";
    if (type && !/html/i.test(type)) throw new FetchSiteError("not_html");
    return parsePage(await readCapped(response), url.toString());
  }
  throw new FetchSiteError("unreachable");
}

/** Picks same-site links worth reading, in order of likely usefulness. */
export function pickFollowUpLinks(home: ParsedPage, limit: number): string[] {
  const homeKey = home.url.replace(/\/$/, "");
  return home.links
    .filter(({ url, text }) => {
      if (url.replace(/\/$/, "") === homeKey) return false;
      if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4)(\?|$)/i.test(url)) return false;
      return USEFUL_LINK.test(url) || USEFUL_LINK.test(text);
    })
    .map(({ url }) => url)
    .slice(0, limit);
}

/**
 * Reads a school's public site: the page the owner gave plus a few linked
 * pages that look like schedule, pricing, FAQ or contact pages. Only public
 * addresses are fetched, and each page is size- and time-capped.
 */
export async function fetchSchoolSite(
  input: string,
  { fetcher = fetch, lookup = defaultLookup }: { fetcher?: Fetcher; lookup?: Lookup } = {},
): Promise<{ url: string; pages: ParsedPage[] }> {
  const start = normalizeSiteUrl(input);
  if (!start) throw new FetchSiteError("invalid_url");
  const home = await fetchPage(start, fetcher, lookup);
  const others = await Promise.allSettled(
    pickFollowUpLinks(home, MAX_PAGES - 1).flatMap((link) => {
      const url = normalizeSiteUrl(link);
      return url ? [fetchPage(url, fetcher, lookup)] : [];
    }),
  );
  return {
    url: home.url,
    pages: [
      home,
      ...others.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
    ],
  };
}
