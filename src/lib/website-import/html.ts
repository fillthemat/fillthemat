/** What one fetched page offers the extractor. */
export type ParsedPage = {
  url: string;
  title: string | null;
  /** Visible text, whitespace collapsed. */
  text: string;
  /** Lower-cased `name`/`property` -> content, e.g. `og:site_name`, `theme-color`. */
  meta: Record<string, string>;
  /** Parsed `application/ld+json` blocks; malformed blocks are skipped. */
  jsonLd: unknown[];
  /** Same-site links with their anchor text, absolute and without a hash. */
  links: { url: string; text: string }[];
  /** Absolute URLs of images that look like the school's logo, best first. */
  logoCandidates: string[];
  /** Images that look like a timetable or price list, e.g. alt "current schedule". */
  infoImages: { url: string; alt: string }[];
  /** Numbers from `tel:` links, in page order. */
  phones: string[];
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
};

const INFO_IMAGE =
  /schedul|timetable|class.?times|pric|rates|tarif|horari|horaire|stundenplan|preise|orari|rooster|時間割|スケジュール|料金/i;

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const point =
        code[1] === "x" || code[1] === "X"
          ? Number.parseInt(code.slice(2), 16)
          : Number(code.slice(1));
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function attributes(tag: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of tag.matchAll(
    /([a-z_:][-a-z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
  )) {
    const name = match[1];
    if (!name) continue;
    result[name.toLowerCase()] = decodeEntities(match[3] ?? match[4] ?? match[5] ?? "");
  }
  return result;
}

function absolute(href: string, base: URL): URL | null {
  try {
    const url = new URL(href, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function sameSite(a: URL, b: URL): boolean {
  const strip = (host: string) => host.replace(/^www\./, "");
  return strip(a.hostname) === strip(b.hostname);
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)\b[^>]*>/gi, "\n")
      .replace(/<(td|th)\b[^>]*>/gi, " | ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();
}

export function parsePage(html: string, pageUrl: string): ParsedPage {
  const base = new URL(pageUrl);
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];

  const meta: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    const key = (attrs.property ?? attrs.name)?.toLowerCase();
    if (key && attrs.content && !(key in meta)) meta[key] = attrs.content.trim();
  }

  const jsonLd: unknown[] = [];
  for (const match of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    try {
      jsonLd.push(JSON.parse(match[1] ?? ""));
    } catch {
      // Sites often ship broken JSON-LD; the rest of the page still helps.
    }
  }

  const links = new Map<string, string>();
  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = attributes(`<a ${match[1] ?? ""}>`).href;
    const url = href ? absolute(href, base) : null;
    if (!url || !sameSite(url, base)) continue;
    const text = htmlToText(match[2] ?? "").slice(0, 80);
    const key = url.toString();
    if (!links.has(key) || (text && !links.get(key))) links.set(key, text);
  }

  const phones = new Set<string>();
  for (const match of html.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)) {
    const raw = decodeEntities(match[1] ?? "");
    let phone = raw;
    try {
      phone = decodeURIComponent(raw);
    } catch {
      // Keep the raw value; malformed escapes are harmless here.
    }
    phone = phone.trim();
    if (/\d{6,}/.test(phone.replace(/\D/g, ""))) phones.add(phone);
  }

  const infoImages = new Map<string, string>();
  const logos: string[] = [];
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    const hint = `${attrs.class ?? ""} ${attrs.id ?? ""} ${attrs.alt ?? ""} ${attrs.src ?? ""}`;
    const imageSrc = attrs.src ?? attrs["data-src"];
    const imageUrl = imageSrc ? absolute(imageSrc, base) : null;
    if (imageUrl && INFO_IMAGE.test(`${attrs.alt ?? ""} ${imageSrc}`)) {
      infoImages.set(imageUrl.toString(), (attrs.alt ?? "").slice(0, 80));
    }
    if (!/logo/i.test(hint)) continue;
    // "instagram logo" and friends are social icons, not the school's logo.
    if (
      /instagram|facebook|twitter|youtube|tiktok|whatsapp|linkedin|google|yelp|social/i.test(hint)
    )
      continue;
    const src = attrs.src ?? attrs["data-src"];
    const url = src ? absolute(src, base) : null;
    if (url) logos.push(url.toString());
  }

  return {
    url: base.toString(),
    title: title ? htmlToText(title) || null : null,
    text: htmlToText(html),
    meta,
    jsonLd,
    links: [...links].map(([url, text]) => ({ url, text })),
    logoCandidates: [...new Set(logos)],
    phones: [...phones],
    infoImages: [...infoImages].slice(0, 6).map(([url, alt]) => ({ url, alt })),
  };
}
