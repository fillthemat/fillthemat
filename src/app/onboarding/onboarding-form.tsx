"use client";

import { useState } from "react";
import { ONBOARDING_DRAFT_KEY } from "@/app/dashboard/settings/website-import";
import { WebsiteScanField } from "@/components/website-scan-field";
import { normalizeSlug } from "@/lib/slug";
import { createSchoolAction, scanWebsiteForOnboardingAction } from "./actions";

const inputClass = "rounded-md border border-page-700 bg-transparent px-3 py-2";

export function OnboardingForm({
  timezones,
  defaultEmail,
}: {
  timezones: string[];
  defaultEmail: string;
}) {
  const [values, setValues] = useState({
    name: "",
    slug: "",
    timezone: "America/New_York",
    city: "",
  });
  const [scannedUrl, setScannedUrl] = useState("");
  const [found, setFound] = useState<string | null>(null);
  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));

  return (
    <form action={createSchoolAction} className="flex flex-col gap-4">
      <WebsiteScanField
        scan={scanWebsiteForOnboardingAction}
        helper="Optional. We read your site to suggest your settings; you review everything before it is saved."
        onScanned={({ url, draft }) => {
          sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify({ url, draft }));
          setScannedUrl(url);
          setValues((previous) => ({
            name: previous.name || draft.name?.slice(0, 80) || "",
            slug: previous.slug || normalizeSlug(draft.name ?? ""),
            timezone:
              draft.timezone && timezones.includes(draft.timezone)
                ? draft.timezone
                : previous.timezone,
            city: previous.city || draft.city?.slice(0, 80) || "",
          }));
          const extras = draft.offerings.length + draft.faqs.length + (draft.pricing ? 1 : 0);
          setFound(
            extras > 0
              ? "We filled in what we could below. After you continue, you can review classes, schedule, pricing and FAQs we found."
              : "We filled in what we could below. Check it before you continue.",
          );
        }}
      />
      {found ? (
        <p role="status" aria-live="polite" className="text-sm text-page-400">
          {found}
        </p>
      ) : null}
      <input type="hidden" name="website" value={scannedUrl} />
      <label className="flex flex-col gap-1 text-sm">
        School name
        <input
          name="name"
          required
          maxLength={80}
          value={values.name}
          onChange={set("name")}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Public URL slug
        <input
          name="slug"
          required
          minLength={3}
          maxLength={48}
          placeholder="tiger-dojo"
          value={values.slug}
          onChange={set("slug")}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Timezone
        <select
          name="timezone"
          value={values.timezone}
          onChange={set("timezone")}
          className={inputClass}
        >
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        City
        <input
          name="city"
          maxLength={80}
          value={values.city}
          onChange={set("city")}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Notification email
        <input
          name="notificationEmail"
          type="email"
          required
          defaultValue={defaultEmail}
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        className="h-11 rounded-full bg-foreground text-sm font-medium text-background"
      >
        Continue
      </button>
    </form>
  );
}
