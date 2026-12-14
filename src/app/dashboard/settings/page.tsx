import { PageHeader } from "@/components/dashboard/page-header";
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
import { resolveSection, type SectionId, sectionMeta } from "./sections";
import { AgentSection } from "./sections/agent-section";
import { BrandingSection } from "./sections/branding-section";
import { FaqsSection } from "./sections/faqs-section";
import { OfferingsSection } from "./sections/offerings-section";
import { PricingSection } from "./sections/pricing-section";
import { ProfileSection } from "./sections/profile-section";
import { ScheduleSection } from "./sections/schedule-section";
import { WebsiteImportSection } from "./sections/website-import-section";
import { WhatsAppSection } from "./sections/whatsapp-section";
import { SettingsShell } from "./settings-shell";

// Reading a school website runs several model steps inside a server action.
export const maxDuration = 300;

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
    <main id="main-content" className="flex flex-col gap-6 md:gap-8">
      <PageHeader
        title="Settings"
        description="What families see on your booking page and what your agent knows about your school."
      />

      <SettingsShell activeSection={section}>
        <section className="flex flex-col gap-6" aria-labelledby="section-title">
          <div className="flex flex-col gap-1 border-b border-border pb-4">
            <h2 id="section-title" className="text-lg font-semibold">
              {meta.title}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">{meta.description}</p>
          </div>
          <SectionContent
            section={section}
            schoolId={school.id}
            school={school}
            location={location}
            preferredOfferingId={params.offering}
          />
        </section>
      </SettingsShell>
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
        windows={windows.map((window) => ({
          id: window.id,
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
        }))}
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
