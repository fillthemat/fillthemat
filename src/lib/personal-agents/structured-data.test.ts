import { describe, expect, it } from "vitest";
import { jsonLdScript, schoolStructuredData } from "./structured-data";

const school = {
  name: "Tiger Dojo",
  address: "1 Main St",
  city: "Austin",
  country: "US",
  phone: "+1 555 0100",
  website: "https://tiger.example",
  logoUrl: null,
};

const offering = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Adult BJJ",
  description: "Gi class",
  minimumAge: 16,
  maximumAge: null,
  attire: null,
  expectations: null,
  active: true,
};

describe("schoolStructuredData", () => {
  it("describes the school, its active trial classes and FAQs", () => {
    const data = schoolStructuredData(
      school,
      {
        offerings: [offering, { ...offering, id: "x", name: "Retired class", active: false }],
        faqs: [{ question: "Parking?", answer: "Behind the building" }],
      },
      "https://fillthemat.test/s/tiger-dojo",
    );
    expect(data["@context"]).toBe("https://schema.org");
    const [location, faq] = data["@graph"];
    expect(location).toMatchObject({
      "@type": "SportsActivityLocation",
      name: "Tiger Dojo",
      url: "https://fillthemat.test/s/tiger-dojo",
      telephone: "+1 555 0100",
      address: { addressLocality: "Austin", addressCountry: "US", streetAddress: "1 Main St" },
      makesOffer: [{ itemOffered: { name: "Trial class: Adult BJJ" } }],
    });
    expect(JSON.stringify(location)).not.toContain("Retired class");
    expect(faq).toMatchObject({
      "@type": "FAQPage",
      mainEntity: [{ name: "Parking?", acceptedAnswer: { text: "Behind the building" } }],
    });
  });

  it("omits the FAQ page when there are no FAQs", () => {
    const data = schoolStructuredData(school, { offerings: [], faqs: [] }, "https://x.test/s/a");
    expect(data["@graph"]).toHaveLength(1);
  });
});

describe("jsonLdScript", () => {
  it("keeps school-written text from closing the script element", () => {
    const hostile = {
      name: "</script><script>alert(1)</script><!-- & \u2028",
    };
    const html = jsonLdScript(hostile);
    expect(html).not.toMatch(/[<>&\u2028]/);
    expect(JSON.parse(html)).toEqual(hostile);
  });
});
