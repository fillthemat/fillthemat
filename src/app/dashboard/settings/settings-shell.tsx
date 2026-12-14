"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { isSectionId, SECTION_GROUPS, sectionHref, type SectionId, SECTIONS } from "./sections";

export function SettingsShell({
  activeSection,
  children,
}: {
  activeSection: SectionId;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
      <SectionPicker active={activeSection} />
      <SettingsNav active={activeSection} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Small screens get one labelled menu instead of a row of nine tabs that scrolls sideways. */
function SectionPicker({ active }: { active: SectionId }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5 lg:hidden">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Settings section
      </label>
      <NativeSelect
        id={id}
        value={active}
        onChange={(event) => {
          const next = event.target.value;
          if (isSectionId(next)) router.push(sectionHref(next));
        }}
      >
        {SECTION_GROUPS.map((group) => (
          <optgroup key={group.id} label={group.label}>
            {SECTIONS.filter((section) => section.group === group.id).map((section) => (
              <option key={section.id} value={section.id}>
                {section.label}
              </option>
            ))}
          </optgroup>
        ))}
      </NativeSelect>
    </div>
  );
}

function SettingsNav({ active }: { active: SectionId }) {
  return (
    <nav
      aria-label="Settings categories"
      className="hidden lg:sticky lg:top-6 lg:flex lg:w-48 lg:shrink-0 lg:flex-col lg:gap-5 lg:self-start"
    >
      {SECTION_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          <p className="px-3 text-xs font-medium text-muted-foreground">{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {SECTIONS.filter((section) => section.group === group.id).map((section) => (
              <li key={section.id}>
                <Button
                  asChild
                  variant={section.id === active ? "secondary" : "ghost"}
                  className="w-full justify-start"
                >
                  <Link
                    href={sectionHref(section.id)}
                    aria-current={section.id === active ? "page" : undefined}
                  >
                    {section.label}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
