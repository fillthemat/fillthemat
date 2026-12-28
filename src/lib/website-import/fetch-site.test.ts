import { describe, expect, it, vi } from "vitest";
import {
  candidateLinks,
  fetchPage,
  fetchSchoolSite,
  FetchSiteError,
  fetchSitemapLinks,
  isPublicAddress,
  normalizeSiteUrl,
} from "./fetch-site";
import { parsePage } from "./html";

const publicLookup = async () => [{ address: "93.184.216.34" }];

function html(body: string, init: ResponseInit = {}) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
    ...init,
  });
}

describe("normalizeSiteUrl", () => {
  it("adds https to a bare domain and drops the hash", () => {
    expect(normalizeSiteUrl(" tigerdojo.com/#top ")?.toString()).toBe("https://tigerdojo.com/");
  });

  it.each([
    "",
    "ftp://tigerdojo.com",
    "https://user:pw@tigerdojo.com",
    "localhost",
    "a b.com",
    "https://tigerdojo.com:8080",
  ])("rejects %j", (input) => {
    expect(normalizeSiteUrl(input)).toBeNull();
  });
});

describe("isPublicAddress", () => {
  it.each([
    "10.0.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.5.4",
    "192.168.1.1",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::7f00:1",
    "64:ff9b::a00:1",
    "2002:a00:1::",
    "240.0.0.1",
    "not an address",
  ])("refuses %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["93.184.216.34", "2606:4700::1111", "172.32.0.1", "::ffff:5db8:d822"])(
    "allows %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );
});

describe("fetchSchoolSite", () => {
  it("reads the homepage and linked schedule and pricing pages, skipping other sites", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "https://tigerdojo.com/") {
        return html(
          `<a href="/schedule">Class schedule</a><a href="/pricing">Rates</a><a href="/blog/post">Blog</a><a href="https://other.com/schedule">Partner</a>`,
        );
      }
      return html(`<p>${url}</p>`);
    });
    const site = await fetchSchoolSite("tigerdojo.com", { fetcher, lookup: publicLookup });
    expect(site.pages.map((page) => page.url)).toEqual([
      "https://tigerdojo.com/",
      "https://tigerdojo.com/schedule",
      "https://tigerdojo.com/pricing",
    ]);
  });

  it("refuses hosts that resolve to private addresses", async () => {
    const fetcher = vi.fn();
    await expect(
      fetchSchoolSite("intranet.example.com", {
        fetcher,
        lookup: async () => [{ address: "10.1.2.3" }],
      }),
    ).rejects.toEqual(new FetchSiteError("blocked_address"));
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("resolves each request once and fetches at those addresses, IPv4 first", async () => {
    const lookup = vi.fn(async () => [
      { address: "2606:4700::1111" },
      { address: "93.184.216.34" },
    ]);
    const fetcher = vi.fn(async (_url: URL, _addresses: string[]) => html("<p>Dojo</p>"));
    await fetchPage(new URL("https://tigerdojo.com/"), fetcher, lookup);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[1]).toEqual(["93.184.216.34", "2606:4700::1111"]);
  });

  it("re-checks the address after a redirect", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } }),
    );
    await expect(
      fetchSchoolSite("tigerdojo.com", { fetcher, lookup: publicLookup }),
    ).rejects.toEqual(new FetchSiteError("blocked_address"));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("reports pages that are not HTML", async () => {
    const fetcher = vi.fn(
      async () => new Response("%PDF", { headers: { "content-type": "application/pdf" } }),
    );
    await expect(
      fetchSchoolSite("tigerdojo.com/menu.pdf", { fetcher, lookup: publicLookup }),
    ).rejects.toEqual(new FetchSiteError("not_html"));
  });
});

describe("candidateLinks", () => {
  it("puts keyword matches in any listed language first and skips files", () => {
    const home = parsePage(
      `<a href="/blog">Blog</a><a href="/stundenplan">Trainingszeiten</a><a href="/menu.pdf">Menü</a>
       <a href="/%E6%96%99%E9%87%91">料金</a>`,
      "https://dojo.de/",
    );
    expect(
      candidateLinks(home, [{ url: "https://dojo.de/preise", text: "preise" }]).map(
        ({ url }) => url,
      ),
    ).toEqual([
      "https://dojo.de/stundenplan",
      "https://dojo.de/%E6%96%99%E9%87%91",
      "https://dojo.de/preise",
      "https://dojo.de/blog",
    ]);
  });
});

describe("fetchSitemapLinks", () => {
  it("follows a sitemap index to its page sitemap and keeps same-site pages", async () => {
    const docs: Record<string, string> = {
      "https://dojo.com/sitemap.xml": `<sitemapindex><sitemap><loc>https://dojo.com/post-sitemap.xml</loc></sitemap><sitemap><loc>https://dojo.com/page-sitemap.xml</loc></sitemap></sitemapindex>`,
      "https://dojo.com/page-sitemap.xml": `<urlset><url><loc><![CDATA[https://dojo.com/kids-classes/]]></loc></url><url><loc>https://other.com/x</loc></url></urlset>`,
      "https://dojo.com/post-sitemap.xml": `<urlset><url><loc>https://dojo.com/news/1</loc></url></urlset>`,
    };
    const fetcher = vi.fn(async (input: RequestInfo | URL) =>
      html(docs[String(input)] ?? "", { headers: { "content-type": "application/xml" } }),
    );
    const links = await fetchSitemapLinks(new URL("https://dojo.com/"), fetcher, publicLookup);
    expect(links.map(({ url }) => url)).toEqual([
      "https://dojo.com/kids-classes/",
      "https://dojo.com/news/1",
    ]);
    expect(links[0]?.text).toBe("kids classes");
  });
});
