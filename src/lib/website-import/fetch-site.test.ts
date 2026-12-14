import { describe, expect, it, vi } from "vitest";
import { fetchSchoolSite, FetchSiteError, isPublicAddress, normalizeSiteUrl } from "./fetch-site";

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
  ])("refuses %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["93.184.216.34", "2606:4700::1111", "172.32.0.1"])("allows %s", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });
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
