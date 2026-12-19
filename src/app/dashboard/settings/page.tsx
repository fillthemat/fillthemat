import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { requireSchool } from "@/lib/auth/current-school";
import { listTimezones } from "@/lib/timezones";
import {
  whatsappApiVersion,
  whatsappAppId,
  whatsappEmbeddedSignupConfigId,
  whatsappSignupConfigured,
} from "@/lib/whatsapp/config";
import { formatTimezone, serializeTimestamp } from "./format";
import { loadFaqs, loadOfferings, loadWhatsAppConnection, loadWindows } from "./queries";
import { SectionPicker } from "./section-picker";
import { groupLabel, resolveSection, sectionHref, type SectionId, sectionMeta } from "./sections";
import { AgentSection } from "./sections/agent-section";
import { BrandingSection } from "./sections/branding-section";
import { FaqsSection } from "./sections/faqs-section";
import { OfferingsSection } from "./sections/offerings-section";
import { PricingSection } from "./sections/pricing-section";
import { ProfileSection } from "./sections/profile-section";
import { ScheduleSection, type ScheduleWindowItem } from "./sections/schedule-section";
import { WebsiteImportSection } from "./sections/website-import-section";
import { WhatsAppSection } from "./sections/whatsapp-section";

// Reading a school website runs several model steps inside a server action.
export const maxDuration = 300;

/** Sections with a calendar or a side-by-side preview use the full width; forms stay readable. */
const WIDE_SECTIONS: ReadonlySet<SectionId> = new Set([
  "offerings",
  "schedule",
  "agent",
  "branding",
]);

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; offering?: string }>;
}) {
  const [{ school }, params] = await Promise.all([requireSchool(), searchParams]);
  const section: SectionId = resolveSection(params.section);
  const meta = sectionMeta(section);
  const location = [school.address, school.city].filter(Boolean).join(", ") || null;

  return (
    <main id="main-content" className="flex flex-col gap-6">
      <SectionPicker active={section} />
      <PageHeader
        eyebrow={`Settings · ${groupLabel(meta.group)}`}
        title={meta.title}
        titleId="section-title"
        description={meta.description}
      />
      {section === "offerings" || section === "schedule" ? <ClassViews active={section} /> : null}
      <div className={WIDE_SECTIONS.has(section) ? "min-w-0" : "max-w-3xl min-w-0"}>
        <SectionContent
          section={section}
          schoolId={school.id}
          school={school}
          location={location}
          preferredOfferingId={params.offering}
        />
      </div>
    </main>
  );
}

async function SectionContent({
  section,
  schoolId,
  school,
  location,
  preferredOfferingId,
}: {
  section: SectionId;
  schoolId: string;
  school: Awaited<ReturnType<typeof requireSchool>>["school"];
  location: string | null;
  preferredOfferingId?: string;
}) {
  if (section === "whatsapp") {
    return (
      <WhatsAppSection
        appId={whatsappAppId()}
        configId={whatsappEmbeddedSignupConfigId()}
        apiVersion={whatsappApiVersion()}
        configured={whatsappSignupConfigured()}
        eligible={Boolean(school.approved_at && school.published_at)}
        connection={await loadWhatsAppConnection(schoolId)}
        business={{
          name: school.name,
          email: school.notification_email,
          website: school.website ?? "",
          country: school.country,
        }}
      />
    );
  }
  if (section === "import") {
    const [offerings, faqs] = await Promise.all([loadOfferings(schoolId), loadFaqs(schoolId)]);
    return (
      <WebsiteImportSection
        current={{
          published: school.published_at != null,
          name: school.name,
          website: school.website ?? "",
          phone: school.phone ?? "",
          address: school.address ?? "",
          city: school.city ?? "",
          country: school.country,
          timezone: school.timezone,
          parkingNotes: school.parking_notes ?? "",
          accessNotes: school.access_notes ?? "",
          trialGuidance: school.trial_guidance ?? "",
          pricing: school.pricing ?? "",
          welcomeMessage: school.welcome_message ?? "",
          logoUrl: school.logo_url ?? "",
          primaryColor: school.primary_color ?? "",
          offeringNames: offerings.map((offering) => offering.name),
          faqQuestions: faqs.map((faq) => faq.question),
        }}
      />
    );
  }
  if (section === "profile") {
    const published = school.published_at != null;
    return (
      <ProfileSection
        published={published}
        timezones={published ? [] : listTimezones()}
        initialValues={{
          name: school.name,
          slug: school.slug,
          timezone: school.timezone,
          notificationEmail: school.notification_email,
          phone: school.phone ?? "",
          website: school.website ?? "",
          address: school.address ?? "",
          city: school.city ?? "",
          country: school.country,
          parkingNotes: school.parking_notes ?? "",
          accessNotes: school.access_notes ?? "",
          trialGuidance: school.trial_guidance ?? "",
          weeklyReport: school.weekly_report_enabled ? "on" : "off",
        }}
      />
    );
  }

  if (section === "offerings") {
    const [offerings, windows] = await Promise.all([
      loadOfferings(schoolId),
      loadWindows(schoolId),
    ]);
    return (
      <OfferingsSection
        offerings={offerings.map((offering) => ({
          id: offering.id,
          name: offering.name,
          description: offering.description,
          minimumAge: offering.minimum_age,
          maximumAge: offering.maximum_age,
          attire: offering.attire,
          expectations: offering.expectations,
          active: offering.active,
          updatedAt: serializeTimestamp(offering.updated_at),
          windowCount: windows.filter((window) => window.trial_offering_id === offering.id).length,
          activeWindowCount: windows.filter(
            (window) => window.trial_offering_id === offering.id && window.active,
          ).length,
        }))}
        windows={windows.map(toWindowItem)}
        timezoneLabel={formatTimezone(school.timezone)}
      />
    );
  }

  if (section === "schedule") {
    const [offerings, windows] = await Promise.all([
      loadOfferings(schoolId),
      loadWindows(schoolId),
    ]);
    return (
      <ScheduleSection
        preferredOfferingId={preferredOfferingId}
        timezoneLabel={formatTimezone(school.timezone)}
        offerings={offerings.map((offering) => ({
          id: offering.id,
          name: offering.name,
          active: offering.active,
        }))}
        windows={windows.map(toWindowItem)}
      />
    );
  }

  if (section === "pricing") {
    return <PricingSection pricing={school.pricing ?? ""} />;
  }

  if (section === "faqs") {
    const faqRows = await loadFaqs(schoolId);
    return (
      <FaqsSection
        faqs={faqRows.map((faq) => ({
          id: faq.id,
          question: faq.question,
          answer: faq.answer,
          updatedAt: serializeTimestamp(faq.updated_at),
        }))}
      />
    );
  }

  if (section === "agent") {
    return (
      <AgentSection
        welcomeMessage={school.welcome_message ?? ""}
        agentInstructions={school.agent_instructions ?? ""}
        schoolName={school.name}
        location={location}
        logoUrl={school.logo_url}
        primaryColor={school.primary_color}
      />
    );
  }

  return (
    <BrandingSection
      logoUrl={school.logo_url ?? ""}
      primaryColor={school.primary_color ?? ""}
      schoolName={school.name}
      location={location}
      welcomeMessage={school.welcome_message ?? ""}
    />
  );
}

function toWindowItem(window: Awaited<ReturnType<typeof loadWindows>>[number]): ScheduleWindowItem {
  return {
    id: window.id,
    offeringId: window.trial_offering_id,
    offeringName: window.offering_name,
    offeringActive: window.offering_active,
    dayOfWeek: window.day_of_week,
    startMinute: window.start_minute,
    durationMinutes: window.duration_minutes,
    capacity: window.capacity,
    label: window.label,
    active: window.active,
    onCalendar: window.on_calendar,
    hasUpcomingBooking: window.has_upcoming_booking,
    maxUpcomingBooked: window.max_upcoming_booked,
  };
}

/** Classes has two views of the same data: each class with its times, or the week. */
function ClassViews({ active }: { active: "offerings" | "schedule" }) {
  const views = [
    { id: "offerings", label: "By class" },
    { id: "schedule", label: "Week" },
  ] as const;
  return (
    <nav aria-label="Class views" className="flex gap-1">
      {views.map((view) => (
        <Button
          key={view.id}
          asChild
          variant={view.id === active ? "secondary" : "ghost"}
          size="sm"
        >
          <Link href={sectionHref(view.id)} aria-current={view.id === active ? "page" : undefined}>
            {view.label}
          </Link>
        </Button>
      ))}
    </nav>
  );
}
