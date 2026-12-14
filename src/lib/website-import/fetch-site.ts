import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { Fetcher } from "@/lib/fetcher";
import { type ParsedPage, parsePage } from "./html";

export const MAX_PAGES = 6;
const MAX_PAGE_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 4_000_000;
const IMAGE_TYPES = /^image\/(png|jpeg|webp|gif)\b/i;
const MAX_REDIRECTS = 4;
const PAGE_TIMEOUT_MS = 8_000;

const MAX_SITEMAP_LINKS = 300;

/**
 * Words in a link's text or address that suggest school facts, in English,
 * Spanish, Portuguese, French, German, Italian, Dutch and Japanese. Used when
 * no model picks the links, and to order the candidates a model sees.
 */
const USEFUL_LINK = new RegExp(
  [
    "schedule|timetable|class|program|pricing|price|rates|membership|tuition|fees|faq|question|contact|location|about|kids|adult|trial|free",
    "horario|clases|programa|precio|tarifa|cuota|membres[ií]a|preguntas|contacto|ubicaci[oó]n|nosotros|ni[nñ]os|adultos|prueba|gratis",
    "hor[aá]rio|aulas|pre[cç]o|planos|mensalidade|perguntas|contato|sobre|crian[cç]as|experimental",
    "horaires|cours|tarif|prix|abonnement|questions|nous|enfants|essai|gratuit",
    "stundenplan|kurse|trainingszeiten|preise|beitr[aä]ge|mitgliedschaft|fragen|kontakt|[uü]ber-uns|kinder|erwachsene|probetraining",
    "orari|corsi|prezzi|tariffe|domande|contatti|chi-siamo|bambini|adulti|prova",
    "rooster|lessen|prijzen|tarieven|vragen|over-ons|volwassenen|proefles",
    "スケジュール|時間割|クラス|料金|月謝|よくある質問|お問い合わせ|アクセス|キッズ|体験",
  ].join("|"),
  "i",
);

/** A same-site page the site links to or lists in its sitemap. */
export type CandidateLink = { url: string; text: string };

export type FetchSiteFailure = "invalid_url" | "blocked_address" | "unreachable" | "not_html";

export class FetchSiteError extends Error {
  constructor(readonly code: FetchSiteFailure) {
    super(code);
  }
}

export type Lookup = (hostname: string) => Promise<{ address: string }[]>;

export const defaultLookup: Lookup = (hostname) => dnsLookup(hostname, { all: true });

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

/** Reads at most `limit` bytes; `complete` is false when the body was longer. */
async function readCapped(
  response: Response,
  limit: number,
): Promise<{ bytes: Uint8Array; complete: boolean }> {
  const reader = response.body?.getReader();
  if (!reader) return { bytes: new Uint8Array(), complete: true };
  const chunks: Uint8Array[] = [];
  let size = 0;
  let complete = false;
  while (size <= limit) {
    const { done, value } = await reader.read();
    if (done) {
      complete = true;
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  return { bytes: Buffer.concat(chunks).subarray(0, limit), complete };
}

/** Fetches one document, re-checking the address on every redirect hop. */
async function fetchDocument(
  start: URL,
  fetcher: Fetcher,
  lookup: Lookup,
  accept: string,
  limit = MAX_PAGE_BYTES,
): Promise<{ url: URL; type: string; bytes: Uint8Array; complete: boolean }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url, lookup);
    let response: Response;
    try {
      response = await fetcher(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        headers: {
          accept,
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
    return {
      url,
      type: response.headers.get("content-type") ?? "",
      ...(await readCapped(response, limit)),
    };
  }
  throw new FetchSiteError("unreachable");
}

export async function fetchPage(start: URL, fetcher: Fetcher, lookup: Lookup): Promise<ParsedPage> {
  const document = await fetchDocument(start, fetcher, lookup, "text/html,application/xhtml+xml");
  if (document.type && !/html/i.test(document.type)) throw new FetchSiteError("not_html");
  return parsePage(new TextDecoder().decode(document.bytes), document.url.toString());
}

/** A schedule or price-list image, for a model that can read pictures. */
export async function fetchImage(
  url: URL,
  fetcher: Fetcher,
  lookup: Lookup,
): Promise<{ mediaType: string; data: string }> {
  const document = await fetchDocument(url, fetcher, lookup, "image/*", MAX_IMAGE_BYTES);
  const mediaType = document.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!IMAGE_TYPES.test(mediaType)) throw new FetchSiteError("not_html");
  if (!document.complete) throw new FetchSiteError("unreachable");
  return { mediaType, data: Buffer.from(document.bytes).toString("base64") };
}

export function sameSite(a: URL, b: URL): boolean {
  return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
}

function readable(value: string): string {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function locations(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)].flatMap((match) =>
    match[1] ? [match[1].replace(/&amp;/g, "&")] : [],
  );
}

/** Same-site page URLs from /sitemap.xml, following one level of sitemap index. */
export async function fetchSitemapLinks(
  home: URL,
  fetcher: Fetcher,
  lookup: Lookup,
): Promise<CandidateLink[]> {
  const read = async (url: URL) => {
    try {
      const document = await fetchDocument(url, fetcher, lookup, "application/xml,text/xml");
      const body = new TextDecoder().decode(document.bytes);
      return /<(urlset|sitemapindex)\b/i.test(body) ? body : "";
    } catch {
      return "";
    }
  };
  const root = await read(new URL("/sitemap.xml", home));
  let xml = root;
  if (/<sitemapindex\b/i.test(root)) {
    // Page sitemaps first; post, product and tag sitemaps rarely hold school facts.
    const children = locations(root)
      .flatMap((loc) => normalizeSiteUrl(loc) ?? [])
      .filter((url) => sameSite(url, home))
      .sort((a, b) => Number(/page/i.test(b.pathname)) - Number(/page/i.test(a.pathname)))
      .slice(0, 2);
    xml = (await Promise.all(children.map(read))).join("\n");
  }
  return locations(xml)
    .flatMap((loc) => normalizeSiteUrl(loc) ?? [])
    .filter((url) => sameSite(url, home))
    .slice(0, MAX_SITEMAP_LINKS)
    .map((url) => ({
      url: url.toString(),
      text: readable(url.pathname)
        .replace(/[/_-]+/g, " ")
        .trim(),
    }));
}

function isUseful({ url, text }: CandidateLink): boolean {
  return USEFUL_LINK.test(readable(url)) || USEFUL_LINK.test(text);
}

/** Links from the page and the sitemap, deduplicated, keyword matches first. */
export function candidateLinks(home: ParsedPage, sitemap: CandidateLink[]): CandidateLink[] {
  const homeKey = home.url.replace(/\/$/, "");
  const seen = new Map<string, CandidateLink>();
  for (const link of [...home.links, ...sitemap]) {
    const key = link.url.replace(/\/$/, "");
    if (key === homeKey || seen.has(key)) continue;
    if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|xml)(\?|$)/i.test(link.url)) continue;
    seen.set(key, link);
  }
  const links = [...seen.values()];
  return [...links.filter(isUseful), ...links.filter((link) => !isUseful(link))];
}

/**
 * Reads a school's public site without a model: the page the owner gave plus a few pages
 * that look like schedule, pricing, FAQ or contact pages, found from its
 * links and sitemap. Only public addresses are fetched, and each page is
 * size- and time-capped.
 */
export async function fetchSchoolSite(
  input: string,
  { fetcher = fetch, lookup = defaultLookup }: { fetcher?: Fetcher; lookup?: Lookup } = {},
): Promise<{ url: string; pages: ParsedPage[] }> {
  const start = normalizeSiteUrl(input);
  if (!start) throw new FetchSiteError("invalid_url");
  const home = await fetchPage(start, fetcher, lookup);
  const candidates = candidateLinks(
    home,
    await fetchSitemapLinks(new URL(home.url), fetcher, lookup),
  );
  const others = await Promise.allSettled(
    // Without a model, keyword matches in page order decide which pages to read.
    candidates
      .filter(isUseful)
      .slice(0, MAX_PAGES - 1)
      .flatMap(({ url: link }) => {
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
