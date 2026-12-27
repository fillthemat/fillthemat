import { ArrowRight, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { DAY_NAMES, formatMinutes, WEEK_ORDER } from "@/app/dashboard/settings/format";
import { BookingChat } from "@/components/booking-chat";
import { LogoMark } from "@/components/brand/logo";
import { LandingSession } from "@/components/landing-session";
import { brandStyle } from "@/lib/brand-color";
import { resolveLinkedTrial } from "@/lib/personal-agents/booking-link";
import { jsonLdScript, schoolStructuredData } from "@/lib/personal-agents/structured-data";
import { getSchoolForLandingAccess, loadSchoolCatalog } from "@/lib/schools/public";
import { publicSchoolUrl } from "@/lib/site-url";
import { plainBlocks } from "@/lib/text/plain-blocks";

function ageLabel(min: number | null, max: number | null): string | null {
  if (min != null && max != null) return min === max ? `Age ${min}` : `Ages ${min}–${max}`;
  if (min != null) return `Ages ${min}+`;
  if (max != null) return `Up to age ${max}`;
  return null;
}

/**
 * A school's public booking page. Prospects mostly arrive from an ad on their
 * phone, so the assistant and Book Trial come first, then what they'd want to
 * know before booking. The page wears the school's own accent colour.
 */
export default async function PublicSchoolPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string; class?: string; slot?: string; link?: string }>;
}) {
  const { slug } = await params;
  const { preview, class: chosenClass, slot, link } = await searchParams;
  const isPreview = preview === "1";
  const school = await getSchoolForLandingAccess(slug, { preview: isPreview });
  if (!school) notFound();

  const published = school.approvedAt != null && school.publishedAt != null;

  const catalog = await loadSchoolCatalog(school.id);
  const location = [school.address, school.city].filter(Boolean).join(", ") || null;
  const offerings = catalog.offerings.filter((offering) => offering.active);
  const initialOfferingId = offerings.some((offering) => offering.id === chosenClass)
    ? chosenClass
    : undefined;
  // A booking confirmation link from a personal agent preselects its trial
  // time; the family still enters their details and confirms through Book Trial.
  const linkedTrial = resolveLinkedTrial({
    slug: school.slug,
    timezone: school.timezone,
    catalog,
    params: { class: chosenClass, slot, link },
  });
  // Class cards link back here with ?class=; keep preview mode on those links.
  const bookHref = (offeringId: string) =>
    `?${new URLSearchParams({ ...(isPreview ? { preview: "1" } : {}), class: offeringId })}#book`;
  const weekTimes = (offeringId: string) =>
    catalog.windows
      .filter((window) => window.active && window.trialOfferingId === offeringId)
      .sort(
        (a, b) =>
          WEEK_ORDER.indexOf(a.dayOfWeek as (typeof WEEK_ORDER)[number]) -
            WEEK_ORDER.indexOf(b.dayOfWeek as (typeof WEEK_ORDER)[number]) ||
          a.startMinute - b.startMinute,
      )
      .map((window) => ({
        id: window.id,
        day: DAY_NAMES[window.dayOfWeek]?.slice(0, 3) ?? "",
        time: formatMinutes(window.startMinute),
      }));
  // Parents arrive from ads looking for their child's class; split by
  // audience when a school teaches both, so neither group has to hunt.
  const youth = offerings.filter((o) => o.maximumAge != null && o.maximumAge < 18);
  const adults = offerings.filter((o) => !youth.includes(o));
  const classGroups =
    youth.length > 0 && adults.length > 0
      ? [
          { title: "Kids and teens", offerings: youth },
          { title: "Adults and all ages", offerings: adults },
        ]
      : [{ title: null, offerings }];
  const arrival = [
    { title: "Your first class", body: school.trialGuidance },
    { title: "Finding us", body: school.accessNotes },
    { title: "Parking", body: school.parkingNotes },
  ].filter((item): item is { title: string; body: string } => Boolean(item.body?.trim()));

  return (
    <div style={brandStyle(school.primaryColor)} className="flex min-h-full flex-col">
      <LandingSession slug={school.slug} preview={isPreview || !published} />
      {published ? (
        <script
          type="application/ld+json"
          // Escaped by jsonLdScript: school text cannot close the script.
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              schoolStructuredData(school, catalog, publicSchoolUrl(school.slug)),
            ),
          }}
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_70%)]"
      />
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 pt-8 pb-16 md:px-8 md:pt-14 lg:grid-cols-[1fr_26rem] lg:gap-14">
        <div className="flex flex-col gap-8 lg:sticky lg:top-8 lg:order-2 lg:self-start">
          <header className="flex flex-col gap-4 lg:hidden">
            <SchoolIdentity name={school.name} logoUrl={school.logoUrl} location={location} />
          </header>
          <BookingChat
            slug={school.slug}
            schoolName={school.name}
            location={location}
            offerings={catalog.offerings}
            welcomeMessage={school.welcomeMessage}
            preview={isPreview || !published}
            initialOfferingId={initialOfferingId}
            linkedTrial={linkedTrial}
          />
        </div>

        <div className="flex flex-col gap-14 lg:order-1">
          <header className="hidden flex-col gap-6 lg:flex">
            <SchoolIdentity name={school.name} logoUrl={school.logoUrl} location={location} large />
            <p className="max-w-xl text-lg text-muted-foreground">
              Ask anything about classes, ages or what to bring, then book a trial class in a couple
              of taps.
            </p>
          </header>

          {offerings.length > 0 ? (
            <section aria-labelledby="classes-heading" className="flex flex-col gap-5">
              <h2 id="classes-heading" className="text-2xl font-extrabold tracking-tight">
                Trial classes
              </h2>
              {classGroups.map((group) => (
                <div key={group.title ?? "all"} className="flex flex-col gap-3">
                  {group.title ? (
                    <h3 className="text-sm font-bold tracking-[0.12em] text-muted-foreground uppercase">
                      {group.title}
                    </h3>
                  ) : null}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {group.offerings.map((offering) => (
                      <ClassCard
                        key={offering.id}
                        offering={offering}
                        times={weekTimes(offering.id)}
                        bookHref={bookHref(offering.id)}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}

          {arrival.length > 0 ? (
            <section aria-labelledby="arrival-heading" className="flex flex-col gap-5">
              <h2 id="arrival-heading" className="text-2xl font-extrabold tracking-tight">
                Before you arrive
              </h2>
              <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border">
                {arrival.map((item) => (
                  <div key={item.title} className="flex flex-col gap-1.5 bg-card p-5">
                    <dt className="text-sm font-bold">{item.title}</dt>
                    <dd className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                      {item.body}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {school.pricing?.trim() ? (
            <section aria-labelledby="pricing-heading" className="flex flex-col gap-5">
              <h2 id="pricing-heading" className="text-2xl font-extrabold tracking-tight">
                Membership and pricing
              </h2>
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">
                {plainBlocks(school.pricing).map((block, index, blocks) =>
                  block.kind === "list" ? (
                    <ul key={index} className="flex flex-col gap-1.5">
                      {block.items.map((item) => (
                        <li key={item} className="flex gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-brand"
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p
                      key={index}
                      className={
                        index === 0 || blocks[index + 1]?.kind === "list"
                          ? "font-semibold whitespace-pre-line text-foreground"
                          : "whitespace-pre-line"
                      }
                    >
                      {block.text}
                    </p>
                  ),
                )}
              </div>
            </section>
          ) : null}

          {catalog.faqs.length > 0 ? (
            <section aria-labelledby="faq-heading" className="flex flex-col gap-5">
              <h2 id="faq-heading" className="text-2xl font-extrabold tracking-tight">
                Questions families ask
              </h2>
              <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
                {catalog.faqs.map((faq) => (
                  <details key={faq.question} className="group px-5 py-4">
                    <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                      {faq.question}
                      <span
                        aria-hidden="true"
                        className="text-xl leading-none text-brand transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="pt-2 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>
      <footer className="border-t border-border">
        <p className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-6 text-xs text-muted-foreground md:px-8">
          <LogoMark className="size-4" />
          Bookings by Fill the Mat
        </p>
      </footer>
    </div>
  );
}

function SchoolIdentity({
  name,
  logoUrl,
  location,
  large = false,
}: {
  name: string;
  logoUrl: string | null;
  location: string | null;
  large?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={`${name} logo`}
          className={
            large
              ? "h-auto max-h-28 w-auto max-w-[60%] self-start object-contain object-left"
              : "h-auto max-h-16 w-auto max-w-[60%] self-start object-contain object-left"
          }
        />
      ) : null}
      <div className="flex flex-col gap-2">
        <h1
          className={
            large
              ? "text-5xl leading-[1.05] font-extrabold tracking-tight xl:text-6xl"
              : "text-3xl leading-tight font-extrabold tracking-tight"
          }
        >
          {name}
        </h1>
        {location ? (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <MapPin aria-hidden="true" className="size-4 text-brand" />
            {location}
          </p>
        ) : null}
      </div>
    </div>
  );
}

type PublicOffering = Awaited<ReturnType<typeof loadSchoolCatalog>>["offerings"][number];

function ClassCard({
  offering,
  times,
  bookHref,
}: {
  offering: PublicOffering;
  times: { id: string; day: string; time: string }[];
  bookHref: string;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold tracking-tight">{offering.name}</h3>
        {ageLabel(offering.minimumAge, offering.maximumAge) ? (
          <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-foreground">
            {ageLabel(offering.minimumAge, offering.maximumAge)}
          </span>
        ) : null}
      </div>
      {offering.description ? (
        <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">
          {offering.description}
        </p>
      ) : null}
      {times.length > 0 ? (
        <ul aria-label="Weekly class times" className="flex flex-wrap gap-1.5">
          {times.map((time) => (
            <li
              key={time.id}
              className="rounded-lg bg-secondary px-2 py-1 text-xs font-semibold tabular-nums"
            >
              {time.day} {time.time}
            </li>
          ))}
        </ul>
      ) : null}
      {offering.attire ? (
        <p className="text-sm">
          <span className="font-semibold">Wear: </span>
          <span className="text-muted-foreground">{offering.attire}</span>
        </p>
      ) : null}
      <a
        href={bookHref}
        className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded-full text-sm font-bold text-brand underline-offset-4 hover:underline"
      >
        Book this class
        <ArrowRight aria-hidden="true" className="size-4" />
        <span className="sr-only">: {offering.name}</span>
      </a>
    </li>
  );
}
