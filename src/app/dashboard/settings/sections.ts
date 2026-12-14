export const SECTION_IDS = [
  "profile",
  "import",
  "offerings",
  "schedule",
  "pricing",
  "faqs",
  "agent",
  "branding",
  "whatsapp",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export type SectionGroup = "school" | "classes" | "agent" | "channels";

export type SectionMeta = {
  id: SectionId;
  /** Short label used in the settings navigation. */
  label: string;
  /** Heading for the section itself. */
  title: string;
  /** One line under the heading that says what the section controls. */
  description: string;
  group: SectionGroup;
};

export const SECTION_GROUPS: readonly { id: SectionGroup; label: string }[] = [
  { id: "school", label: "Your school" },
  { id: "classes", label: "Classes" },
  { id: "agent", label: "Agent" },
  { id: "channels", label: "Channels" },
];

export const SECTIONS: readonly SectionMeta[] = [
  {
    id: "profile",
    label: "School",
    title: "School details",
    description: "Contact details, location and what families need to know when they arrive.",
    group: "school",
  },
  {
    id: "import",
    label: "From website",
    title: "Fill in settings from your website",
    description: "Read your website once and review suggested settings before anything is saved.",
    group: "school",
  },
  {
    id: "branding",
    label: "Branding",
    title: "Branding",
    description: "Your logo and colour on the public booking page.",
    group: "school",
  },
  {
    id: "offerings",
    label: "Trial classes",
    title: "Trial classes",
    description: "The classes families can try, who each one is for and what to wear.",
    group: "classes",
  },
  {
    id: "schedule",
    label: "Schedule",
    title: "Weekly schedule",
    description: "The weekly times each trial class can be booked.",
    group: "classes",
  },
  {
    id: "pricing",
    label: "Pricing",
    title: "Pricing",
    description: "What memberships cost, so your agent can answer price questions.",
    group: "classes",
  },
  {
    id: "agent",
    label: "Greeting and tone",
    title: "Your agent",
    description: "How your agent greets families and the tone it uses.",
    group: "agent",
  },
  {
    id: "faqs",
    label: "FAQs",
    title: "Frequently asked questions",
    description: "Answers your agent can give word for word.",
    group: "agent",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    title: "WhatsApp",
    description: "Let families book a trial class by messaging your school on WhatsApp.",
    group: "channels",
  },
] as const;

export function groupLabel(id: SectionGroup): string {
  return SECTION_GROUPS.find((group) => group.id === id)?.label ?? "";
}

export const DEFAULT_SECTION: SectionId = "profile";

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === "string" && (SECTION_IDS as readonly string[]).includes(value);
}

/** Unknown or missing sections fall back to the first category. */
export function resolveSection(value: unknown): SectionId {
  return isSectionId(value) ? value : DEFAULT_SECTION;
}

export function sectionMeta(id: SectionId): SectionMeta {
  const found = SECTIONS.find((section) => section.id === id);
  if (!found) throw new Error(`Unknown settings section: ${id}`);
  return found;
}

/**
 * Settings categories are deep-linkable through the `section` query parameter,
 * e.g. `/dashboard/settings?section=schedule`.
 */
export function sectionHref(id: SectionId): string {
  return id === DEFAULT_SECTION ? "/dashboard/settings" : `/dashboard/settings?section=${id}`;
}
