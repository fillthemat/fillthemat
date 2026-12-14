"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import {
  isSectionId,
  NAV_SECTIONS,
  navSection,
  SECTION_GROUPS,
  sectionHref,
  type SectionId,
} from "./sections";

/**
 * Wide screens list the settings categories under Settings in the dashboard
 * sidebar, so this page has one navigation column. Small screens, where that
 * sidebar is a tab bar, get one labelled menu instead.
 */
export function SectionPicker({ active }: { active: SectionId }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5 md:hidden">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Settings section
      </label>
      <NativeSelect
        id={id}
        value={navSection(active)}
        onChange={(event) => {
          const next = event.target.value;
          if (isSectionId(next)) router.push(sectionHref(next));
        }}
      >
        {SECTION_GROUPS.map((group) => (
          <optgroup key={group.id} label={group.label}>
            {NAV_SECTIONS.filter((section) => section.group === group.id).map((section) => (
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
