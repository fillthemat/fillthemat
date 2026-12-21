import type { SchoolCatalog } from "@/lib/ai/context";
import type { LandingSchool } from "@/lib/schools/public";

/**
 * schema.org JSON-LD for a published school's landing page: the school as a
 * SportsActivityLocation with its trial classes as offers, and its FAQs as an
 * FAQPage. Only public catalog fields appear.
 */
export function schoolStructuredData(
  school: Pick<
    LandingSchool,
    "name" | "address" | "city" | "country" | "phone" | "website" | "logoUrl"
  >,
  catalog: Pick<SchoolCatalog, "offerings" | "faqs">,
  pageUrl: string,
) {
  const graph: Record<string, unknown>[] = [
    {
      "@type": "SportsActivityLocation",
      "@id": `${pageUrl}#school`,
      name: school.name,
      url: pageUrl,
      ...(school.logoUrl ? { logo: school.logoUrl, image: school.logoUrl } : {}),
      ...(school.phone ? { telephone: school.phone } : {}),
      ...(school.website ? { sameAs: [school.website] } : {}),
      address: {
        "@type": "PostalAddress",
        ...(school.address ? { streetAddress: school.address } : {}),
        ...(school.city ? { addressLocality: school.city } : {}),
        addressCountry: school.country,
      },
      makesOffer: catalog.offerings
        .filter((offering) => offering.active)
        .map((offering) => ({
          "@type": "Offer",
          url: pageUrl,
          itemOffered: {
            "@type": "Service",
            name: `Trial class: ${offering.name}`,
            ...(offering.description ? { description: offering.description } : {}),
          },
        })),
      potentialAction: {
        "@type": "ReserveAction",
        target: { "@type": "EntryPoint", urlTemplate: `${pageUrl}#book` },
        name: "Book a trial class",
      },
    },
  ];
  if (catalog.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: catalog.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * Serializes JSON-LD for an inline <script>. School-written text could hold
 * `</script>` or `<!--`; escaping `<`, `>` and `&` keeps it inside the script.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
