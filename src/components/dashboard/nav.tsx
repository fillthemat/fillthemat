"use client";

import {
  ArrowLeft,
  CalendarCheck,
  CalendarDays,
  CircleQuestionMark,
  Globe,
  House,
  Inbox,
  type LucideIcon,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Palette,
  School,
  Settings,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  NAV_SECTIONS,
  navSection,
  resolveSection,
  SECTION_GROUPS,
  sectionHref,
  type SectionId,
} from "@/app/dashboard/settings/sections";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; icon: LucideIcon; match: "exact" | "prefix" }[] = [
  { href: "/dashboard", label: "Overview", icon: House, match: "exact" },
  { href: "/dashboard/bookings", label: "Bookings", icon: CalendarCheck, match: "prefix" },
  { href: "/dashboard/leads", label: "Leads", icon: Inbox, match: "prefix" },
  {
    href: "/dashboard/conversations",
    label: "Conversations",
    icon: MessagesSquare,
    match: "prefix",
  },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, match: "prefix" },
];

function isActive(pathname: string, href: string, match: "exact" | "prefix") {
  if (match === "exact") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SchoolMark({ schoolName }: { schoolName: string }) {
  const initial = schoolName.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground"
    >
      {initial}
    </span>
  );
}

export function DashboardNav({ schoolName, email }: { schoolName: string; email: string }) {
  const pathname = usePathname();
  const inSettings = isActive(pathname, "/dashboard/settings", "prefix");

  return (
    <header className="z-30 border-b border-border bg-background md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0">
      <div className="flex items-center gap-3 px-4 pt-3 pb-2 md:px-5 md:pt-5 md:pb-4">
        <SchoolMark schoolName={schoolName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{schoolName}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
            Fill the Mat
          </p>
        </div>
        <div className="md:hidden">
          <SignOutButton />
        </div>
      </div>
      <nav
        aria-label="Dashboard"
        className={cn(
          "px-2 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-3 md:pb-4",
          inSettings && "md:hidden",
        )}
      >
        <ul className="grid grid-cols-5 gap-1 md:flex md:flex-col">
          {LINKS.map((link) => {
            const current = isActive(pathname, link.href, link.match);
            const Icon = link.icon;
            return (
              <li key={link.href} className="min-w-0">
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70 md:min-h-10 md:flex-row md:justify-start md:gap-3 md:px-3 md:py-2 md:text-sm",
                    current
                      ? "bg-muted font-semibold text-foreground [&_svg]:text-brand"
                      : "text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {inSettings ? (
        <Suspense fallback={<SettingsNav active={null} />}>
          <ActiveSettingsNav />
        </Suspense>
      ) : null}
      <div className="hidden items-center gap-2 border-t border-border py-4 pr-3 pl-5 md:flex">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Signed in as</p>
          <p className="truncate text-sm" title={email}>
            {email}
          </p>
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}

const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  profile: School,
  import: Globe,
  branding: Palette,
  offerings: CalendarDays,
  schedule: CalendarDays,
  pricing: Tag,
  agent: MessageCircle,
  faqs: CircleQuestionMark,
  whatsapp: MessageSquare,
};

function ActiveSettingsNav() {
  const section = useSearchParams().get("section");
  return <SettingsNav active={navSection(resolveSection(section))} />;
}

/**
 * Inside Settings the sidebar becomes the settings menu, with a way back, as in
 * Linear, Slack and GitHub. One column, full width for labels, no nesting.
 * Phones keep the tab bar and use the section picker on the page.
 */
function SettingsNav({ active }: { active: SectionId | null }) {
  return (
    <nav
      aria-label="Settings categories"
      className="hidden md:flex md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:px-3 md:pb-4"
    >
      <Link
        href="/dashboard"
        className="flex min-h-9 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
        Back to dashboard
      </Link>
      <p className="mt-4 px-3 text-base font-semibold">Settings</p>
      {SECTION_GROUPS.map((group) => (
        <div key={group.id} className="mt-5 flex flex-col gap-0.5">
          <p className="px-3 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {NAV_SECTIONS.filter((section) => section.group === group.id).map((section) => {
              const current = section.id === active;
              const Icon = SECTION_ICONS[section.id];
              return (
                <li key={section.id}>
                  <Link
                    href={sectionHref(section.id)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex min-h-9 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/70",
                      current
                        ? "bg-muted font-semibold text-foreground [&_svg]:text-brand"
                        : "text-foreground/85",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{section.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
