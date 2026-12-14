import { expect, it } from "vitest";
import { htmlToText, parsePage } from "./html";

it("keeps visible text and drops scripts, styles and tags", () => {
  expect(
    htmlToText(
      "<style>p{}</style><h1>Tiger&nbsp;Dojo</h1><script>alert(1)</script><p>Kids &amp; adults</p>",
    ),
  ).toBe("Tiger Dojo\nKids & adults");
});

it("reads meta tags, JSON-LD, same-site links, phones and logos", () => {
  const page = parsePage(
    `<html><head><title>Tiger Dojo | Home</title>
      <meta property="og:site_name" content="Tiger Dojo">
      <meta name="theme-color" content="#aa2200">
      <script type="application/ld+json">{"@type":"SportsActivityLocation","name":"Tiger Dojo"}</script>
      <script type="application/ld+json">{broken</script>
    </head><body>
      <img class="site-logo" src="/img/logo.png">
      <a href="/schedule#kids">Schedule</a>
      <a href="https://www.tigerdojo.com/pricing">Pricing</a>
      <a href="https://facebook.com/tigerdojo">Facebook</a>
      <a href="tel:+1%20555%20123%204567">Call</a>
    </body></html>`,
    "https://tigerdojo.com/",
  );
  expect(page.title).toBe("Tiger Dojo | Home");
  expect(page.meta["og:site_name"]).toBe("Tiger Dojo");
  expect(page.meta["theme-color"]).toBe("#aa2200");
  expect(page.jsonLd).toEqual([{ "@type": "SportsActivityLocation", name: "Tiger Dojo" }]);
  expect(page.links.map((link) => link.url)).toEqual([
    "https://tigerdojo.com/schedule",
    "https://www.tigerdojo.com/pricing",
  ]);
  expect(page.phones).toEqual(["+1 555 123 4567"]);
  expect(page.logoCandidates).toEqual(["https://tigerdojo.com/img/logo.png"]);
});
