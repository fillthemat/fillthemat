"use client";

import { CalendarCheck, House, Inbox, type LucideIcon, Settings } from "lucide-react";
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
      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
    >
      {initial}
    </span>
  );
}

export function DashboardNav({ schoolName, email }: { schoolName: string; email: string }) {
  const pathname = usePathname();

  return (
    <header className="z-30 border-b border-border bg-background md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0">
      <div className="flex items-center gap-3 px-4 pt-3 pb-2 md:px-5 md:pt-5 md:pb-4">
        <SchoolMark schoolName={schoolName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{schoolName}</p>
          <p className="truncate text-xs text-muted-foreground">Fill the Mat</p>
        </div>
        <div className="md:hidden">
          <SignOutButton />
        </div>
      </div>
      <nav
        aria-label="Dashboard"
        className="px-2 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-3 md:pb-4"
      >
        <ul className="grid grid-cols-4 gap-1 md:flex md:flex-col">
          {LINKS.map((link) => {
            const current = isActive(pathname, link.href, link.match);
            const Icon = link.icon;
            return (
              <li key={link.href} className="min-w-0">
                <Link
                  href={link.href}
                  aria-current={
                    // Inside Settings the sub-item marks the page; the parent marks the area.
                    current ? (link.href === "/dashboard/settings" ? "true" : "page") : undefined
                  }
                  className={cn(
                    "flex min-h-11 flex-col items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70 md:min-h-9 md:flex-row md:justify-start md:gap-3 md:px-3 md:py-2 md:text-sm",
                    current ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </Link>
                {link.href === "/dashboard/settings" && current ? (
                  <Suspense fallback={<SettingsSubnav active={null} />}>
                    <ActiveSettingsSubnav />
                  </Suspense>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>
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

function ActiveSettingsSubnav() {
  const section = useSearchParams().get("section");
  return <SettingsSubnav active={navSection(resolveSection(section))} />;
}

/**
 * Settings categories nest under Settings in the one sidebar, instead of a second
 * column beside it. Small screens use the section picker on the settings page.
 */
function SettingsSubnav({ active }: { active: SectionId | null }) {
  return (
    <nav
      aria-label="Settings categories"
      className="mt-1 ml-5 hidden flex-col gap-3 border-l border-border py-1 pl-3 md:flex"
    >
      {SECTION_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-0.5">
          <p className="px-2 pb-0.5 text-xs text-muted-foreground">{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {NAV_SECTIONS.filter((section) => section.group === group.id).map((section) => {
              const current = section.id === active;
              return (
                <li key={section.id}>
                  <Link
                    href={sectionHref(section.id)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "block rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70",
                      current ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {section.label}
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
