import { ArrowRight, ChevronDown, Circle, CircleCheck } from "lucide-react";
import Link from "next/link";
import type { CurrentSchool } from "@/lib/auth/current-school";
import { CopyLinkButton } from "@/components/dashboard/copy-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { publicSchoolUrl } from "@/lib/site-url";
import { cn } from "@/lib/utils";
import { markPreviewedAction, publishSchoolAction } from "../actions";
import { formatCount } from "../settings/format";
import { sectionHref } from "../settings/sections";
import { formatBookingConversion } from "./format";
import { loadOverviewMetrics } from "./queries";

export async function OverviewBody({
  school,
  errorParam,
  headerList,
}: {
  school: CurrentSchool;
  errorParam?: string;
  headerList: Headers;
}) {
  const metrics = await loadOverviewMetrics();
  const published = !!school.published_at;
  const publicUrl = published ? publicSchoolUrl(school.slug, headerList) : null;
  const conversion = formatBookingConversion(metrics.converted_sessions, metrics.eligible_bookings);
  const steps = readinessSteps({
    approved: !!school.approved_at,
    previewed: !!school.previewed_at,
    hasLocation: !!school.city && !!school.address,
    hasOffering: metrics.active_trial_classes > 0,
    hasWindow: metrics.active_class_times > 0,
  });
  // The first open step is where the owner should go next.
  const nextStepId = steps.find((step) => !step.done)?.id;
  // Until every step is done, Preview is the next useful click, not Publish.
  const ready = steps.every((step) => step.done);
  const emptyPublished =
    published &&
    metrics.upcoming_bookings === 0 &&
    metrics.leads === 0 &&
    metrics.eligible_bookings === 0;

  return (
    <div className="flex flex-col gap-6">
      {errorParam === "not_ready" ? (
        <p role="status" className="text-sm text-destructive">
          Publishing needs approval, a completed preview, a city and street address, contact
          details, and at least one active trial class and class time.
        </p>
      ) : null}

      <section
        className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 md:p-6"
        aria-labelledby="publication"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="publication" className="text-lg font-bold tracking-tight">
                {published ? "Your booking page is live" : "Get your booking page live"}
              </h2>
              <Badge variant={published ? "success" : "muted"}>
                {published ? "Published" : "Unpublished"}
              </Badge>
              {school.approved_at ? null : <Badge variant="warning">Awaiting approval</Badge>}
            </div>
            {publicUrl ? (
              <a
                href={publicUrl}
                className="text-sm break-all text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {publicUrl}
              </a>
            ) : (
              <p className="text-sm text-pretty text-muted-foreground">
                {steps.filter((step) => step.done).length} of {steps.length} steps done. Families
                can book once your page is published.
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {publicUrl ? (
              <>
                <CopyLinkButton url={publicUrl} />
                <Button asChild variant="outline">
                  <a href={publicUrl}>View Page</a>
                </Button>
              </>
            ) : null}
            <form action={markPreviewedAction}>
              <Button
                type="submit"
                variant={published ? "outline" : ready ? "secondary" : "default"}
              >
                Preview
              </Button>
            </form>
            {published ? null : (
              <form action={publishSchoolAction}>
                <Button type="submit" variant={ready ? "default" : "outline"}>
                  Publish
                  <ArrowRight aria-hidden="true" />
                </Button>
              </form>
            )}
          </div>
        </div>
        {published ? null : (
          <ol className="grid gap-2.5 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map((step) => (
              <li key={step.id} className="flex items-start gap-2.5 text-sm">
                {step.done ? (
                  <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                ) : (
                  <Circle
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      step.id === nextStepId ? "text-brand" : "text-muted-foreground",
                    )}
                  />
                )}
                <span
                  className={cn(
                    step.done ? "text-muted-foreground" : "text-foreground",
                    step.id === nextStepId && "font-semibold",
                  )}
                >
                  <span className="sr-only">{step.done ? "Done: " : "To do: "}</span>
                  {step.href && !step.done ? (
                    <Link href={step.href} className="underline underline-offset-4">
                      {step.label}
                    </Link>
                  ) : (
                    step.label
                  )}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-label="Summary" className="flex flex-col gap-3">
        {/* One grouped surface, not three cards (docs/dashboard-design-system.md). */}
        <div className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <MetricCell
            label="Upcoming bookings"
            value={String(metrics.upcoming_bookings)}
            evidence="Scheduled from now"
            action={
              <Link
                href="/dashboard/bookings?filter=upcoming&status=booked"
                className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                View bookings
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            }
          />
          <MetricCell
            label="Leads"
            value={String(metrics.leads)}
            evidence="All time"
            action={
              <Link
                href="/dashboard/leads"
                className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                View leads
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            }
          />
          <MetricCell
            label="Visit to booking"
            value={conversion.value}
            evidence={conversion.evidence}
          />
        </div>
        {emptyPublished ? (
          <p className="text-sm text-pretty text-muted-foreground">
            No public-page activity yet.{" "}
            {publicUrl ? (
              <a href={publicUrl} className="underline-offset-4 hover:underline">
                View your public page
              </a>
            ) : null}
          </p>
        ) : null}
        {!published && metrics.upcoming_bookings === 0 && metrics.leads === 0 ? (
          <p className="text-sm text-pretty text-muted-foreground">
            Counts stay at zero until families use your public page.
          </p>
        ) : null}
      </section>

      {metrics.failed_emails > 0 ? (
        <p role="status" className="text-sm text-warning">
          {metrics.failed_emails === 1
            ? "1 email in the last 30 days failed, bounced or was marked as spam."
            : `${metrics.failed_emails} emails in the last 30 days failed, bounced or were marked as spam.`}
        </p>
      ) : null}

      <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
        <details className="group text-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium md:px-5 [&::-webkit-details-marker]:hidden">
            Booking activity and definitions
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <dl className="grid gap-x-6 gap-y-4 px-4 pt-1 pb-5 sm:grid-cols-2 md:px-5">
            <Detail
              label="Page visits"
              value={metrics.eligible_bookings}
              hint="Visits to your live public page. Preview and known-bot sessions are excluded when the session is created. This does not mean every bot is eliminated, and these are not booking-ready prospects."
            />
            <Detail
              label="Visits that booked"
              value={metrics.converted_sessions}
              hint="Page visits that made at least one booking. A later cancellation does not undo that a booking was made. Each session counts once."
            />
            <Detail
              label="Chat-assisted bookings"
              value={metrics.chat_assisted_booking_events}
              hint="Recorded booking-confirmation events with source = chat. These are event counts, not the same as converted sessions."
            />
            <Detail
              label="Active trial classes"
              value={metrics.active_trial_classes}
              hint="Configuration count, not traffic."
              action={
                <Link
                  href={sectionHref("offerings")}
                  className="text-sm underline-offset-4 hover:underline"
                >
                  Trial classes
                </Link>
              }
            />
            <Detail
              label="Active class times"
              value={metrics.active_class_times}
              hint="Configuration count, not traffic."
              action={
                <Link
                  href={sectionHref("schedule")}
                  className="text-sm underline-offset-4 hover:underline"
                >
                  Schedule
                </Link>
              }
            />
          </dl>
        </details>

        <details className="group text-sm text-muted-foreground">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-foreground md:px-5 [&::-webkit-details-marker]:hidden">
            <span>
              System status
              {metrics.failed_emails > 0 ? (
                <span className="ml-2 font-normal text-warning">
                  {formatCount(metrics.failed_emails, "email failure")}
                </span>
              ) : null}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <dl className="grid gap-2 px-4 pt-1 pb-5 md:px-5">
            <Detail
              label="Email failures"
              value={metrics.failed_emails}
              hint="Emails from the last 30 days that failed for good, bounced or were marked as spam. Emails waiting for another try are not counted."
            />
          </dl>
        </details>
      </div>
    </div>
  );
}

function MetricCell({
  label,
  value,
  evidence,
  action,
}: {
  label: string;
  value: string;
  evidence: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 p-4 md:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-metric leading-none font-semibold tabular-nums md:text-metric-lg">
        {value}
      </p>
      <p className="text-xs leading-relaxed text-pretty text-muted-foreground md:text-sm">
        {evidence}
      </p>
      {action ? <div className="mt-auto pt-1">{action}</div> : null}
    </div>
  );
}

function Detail({
  label,
  value,
  hint,
  action,
}: {
  label: string;
  value: string | number;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">
        {value}
        {hint ? (
          <p className="mt-1 text-xs font-normal text-pretty text-muted-foreground">{hint}</p>
        ) : null}
        {action ? <p className="mt-1">{action}</p> : null}
      </dd>
    </div>
  );
}

type ReadinessStep = {
  id: string;
  label: string;
  done: boolean;
  href?: string;
};

function readinessSteps({
  approved,
  previewed,
  hasLocation,
  hasOffering,
  hasWindow,
}: {
  approved: boolean;
  previewed: boolean;
  hasLocation: boolean;
  hasOffering: boolean;
  hasWindow: boolean;
}): ReadinessStep[] {
  return [
    {
      id: "location",
      label: "Add a city and street address",
      done: hasLocation,
      href: sectionHref("profile"),
    },
    {
      id: "offering",
      label: "Add an active trial class",
      done: hasOffering,
      href: sectionHref("offerings"),
    },
    {
      id: "window",
      label: "Add an active class time",
      done: hasWindow,
      href: sectionHref("schedule"),
    },
    { id: "preview", label: "Preview the public page", done: previewed },
    {
      id: "approval",
      label: approved ? "Approved by Fill the Mat" : "Awaiting approval",
      done: approved,
    },
  ];
}
