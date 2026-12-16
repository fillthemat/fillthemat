"use client";

import { MapPin } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { brandStyle } from "@/lib/brand-color";

const DEFAULT_WELCOME =
  "Hi! I can answer questions about our classes and help you book a free trial.";

/**
 * Representative rendering of the page families see, in the same dark
 * theme and school accent as the live page. It shows layout and content,
 * not agent behavior.
 */
export function PublicPagePreview({
  schoolName,
  location,
  logoUrl,
  accentColor,
  welcomeMessage,
  showBranding = true,
}: {
  schoolName: string;
  location: string | null;
  logoUrl?: string;
  accentColor?: string;
  welcomeMessage: string;
  showBranding?: boolean;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const validLogo = showBranding && logoUrl?.startsWith("https://") && !logoFailed ? logoUrl : null;

  return (
    <div
      style={brandStyle(showBranding ? accentColor : undefined) as CSSProperties | undefined}
      className="relative overflow-hidden rounded-2xl border border-border bg-background text-foreground"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_70%)]"
      />
      <div className="relative flex flex-col gap-4 p-5">
        {showBranding ? (
          validLogo ? (
            <img
              src={validLogo}
              alt={`${schoolName} logo`}
              loading="lazy"
              onError={() => setLogoFailed(true)}
              className="h-auto max-h-16 w-auto max-w-preview-logo self-start object-contain object-left"
            />
          ) : (
            <div className="flex h-10 items-center self-start rounded-lg border border-dashed border-input px-3 text-xs text-muted-foreground">
              {logoUrl && logoFailed ? "That image did not load" : "No logo yet"}
            </div>
          )
        ) : null}

        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold tracking-tight">{schoolName}</p>
          {location ? (
            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin aria-hidden="true" className="size-3 shrink-0 text-brand" />
              {location}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="line-clamp-6 rounded-2xl rounded-tl-md bg-secondary px-3.5 py-2.5 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
            {welcomeMessage.trim() || DEFAULT_WELCOME}
          </p>
        </div>

        <div className="flex h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
          Book a trial class
        </div>
      </div>
    </div>
  );
}
