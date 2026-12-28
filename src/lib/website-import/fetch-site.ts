import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { type AddressFetcher, fetchAtAddress } from "./address-fetch";
import { type ParsedPage, parsePage, sameSite } from "./html";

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

const NON_PUBLIC = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  NON_PUBLIC.addSubnet(network, prefix, "ipv4");
  // The same range written as an IPv4-mapped IPv6 address.
  NON_PUBLIC.addSubnet(`::ffff:${network}`, 96 + prefix, "ipv6");
}
for (const [network, prefix] of [
  ["::", 96], // unspecified, loopback and IPv4-compatible
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48], // local-use NAT64
  ["2001::", 32], // Teredo
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local
  ["ff00::", 8], // multicast
] as const) {
  NON_PUBLIC.addSubnet(network, prefix, "ipv6");
}

/** True for addresses on the public internet; private, loopback and link-local are refused. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  return !NON_PUBLIC.check(address, family === 4 ? "ipv4" : "ipv6");
}

/** The host's addresses, IPv4 first. Refuses the host unless every one is public. */
async function resolvePublicHost(url: URL, lookup: Lookup): Promise<string[]> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/(^|\.)(localhost|local|internal)$/i.test(host)) throw new FetchSiteError("blocked_address");
  let addresses: string[];
  try {
    addresses = isIP(host) ? [host] : (await lookup(host)).map(({ address }) => address);
  } catch {
    throw new FetchSiteError("unreachable");
  }
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) {
    throw new FetchSiteError("blocked_address");
  }
  return addresses.sort((a, b) => isIP(a) - isIP(b));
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

/** Fetches one document, resolving and checking the host on every redirect hop. */
async function fetchDocument(
  start: URL,
  fetcher: AddressFetcher,
  lookup: Lookup,
  accept: string,
  limit = MAX_PAGE_BYTES,
): Promise<{ url: URL; type: string; bytes: Uint8Array; complete: boolean }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const addresses = await resolvePublicHost(url, lookup);
    let response: Response;
    try {
      response = await fetcher(url, addresses, {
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

export async function fetchPage(
  start: URL,
  fetcher: AddressFetcher,
  lookup: Lookup,
): Promise<ParsedPage> {
  const document = await fetchDocument(start, fetcher, lookup, "text/html,application/xhtml+xml");
  if (document.type && !/html/i.test(document.type)) throw new FetchSiteError("not_html");
  return parsePage(new TextDecoder().decode(document.bytes), document.url.toString());
}

/** A schedule or price-list image, for a model that can read pictures. */
export async function fetchImage(
  url: URL,
  fetcher: AddressFetcher,
  lookup: Lookup,
): Promise<{ mediaType: string; data: string }> {
  const document = await fetchDocument(url, fetcher, lookup, "image/*", MAX_IMAGE_BYTES);
  const mediaType = document.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!IMAGE_TYPES.test(mediaType)) throw new FetchSiteError("not_html");
  if (!document.complete) throw new FetchSiteError("unreachable");
  return { mediaType, data: Buffer.from(document.bytes).toString("base64") };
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
  fetcher: AddressFetcher,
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
  {
    fetcher = fetchAtAddress,
    lookup = defaultLookup,
  }: { fetcher?: AddressFetcher; lookup?: Lookup } = {},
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
