"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { SiteDraft } from "@/lib/website-import/scan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { WebsiteScanField } from "@/components/website-scan-field";
import { IDLE_STATE, type SettingsFormState } from "../form-state";
import { DAY_NAMES, formatAgeRange, formatDuration, formatTimezone } from "../format";
import { Badge, Callout, EmptyState } from "../ui/controls";
import { SectionStatus } from "../ui/settings-form";
import {
  buildImportReview,
  type CurrentSettings,
  DEFAULT_CLASS_CAPACITY,
  type ImportReview,
  MULTILINE_FIELDS,
  ONBOARDING_DRAFT_KEY,
} from "../website-import";
import { applyWebsiteImportAction, scanWebsiteAction } from "../website-import-actions";

function formatStart(startTime: string): string {
  const [hour = 0, minute = 0] = startTime.split(":").map(Number);
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function selectedCount(review: ImportReview): number {
  return [...review.fields, ...review.offerings, ...review.faqs].filter((item) => item.selected)
    .length;
}

export function WebsiteImportSection({ current }: { current: CurrentSettings }) {
  const router = useRouter();
  const [review, setReview] = useState<ImportReview | null>(null);
  const [state, setState] = useState<SettingsFormState>(IDLE_STATE);
  const [failures, setFailures] = useState<string[]>([]);
  const [scannedUrl, setScannedUrl] = useState("");
  const [pending, startTransition] = useTransition();

  const showDraft = (url: string, draft: SiteDraft) => {
    setState(IDLE_STATE);
    setFailures([]);
    setReview(buildImportReview(draft, url, current));
  };

  useEffect(() => {
    const stored = sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!stored) return;
    sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
    try {
      const { url, draft } = JSON.parse(stored) as { url: string; draft: SiteDraft };
      setScannedUrl(url);
      setReview(buildImportReview(draft, url, current));
    } catch {
      // A stale or edited value: the owner can scan again.
    }
    // Read once, on arrival from onboarding.
  }, [current]);

  const apply = () => {
    if (!review) return;
    startTransition(async () => {
      const result = await applyWebsiteImportAction({
        fields: Object.fromEntries(
          review.fields
            .filter((field) => field.selected)
            .map((field) => [field.key, field.suggested]),
        ),
        offerings: review.offerings
          .filter((offering) => offering.selected)
          .map(({ selected: _selected, ...offering }) => offering),
        faqs: review.faqs
          .filter((faq) => faq.selected)
          .map(({ question, answer }) => ({ question, answer })),
      });
      setState(result);
      setFailures(result.failures);
      // Saved items would duplicate on a second save, so the review always closes.
      setReview(null);
      router.refresh();
    });
  };

  const update = (change: (draft: ImportReview) => void) =>
    setReview((previous) => {
      if (!previous) return previous;
      const next = structuredClone(previous);
      change(next);
      return next;
    });

  const nothingNew =
    review &&
    review.fields.length === 0 &&
    review.offerings.length === 0 &&
    review.faqs.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <Callout>
        We read your public website and suggest settings. Nothing is saved until you review the
        suggestions and choose Save Selected. Settings you already filled in stay unticked.
      </Callout>

      <WebsiteScanField
        // Remount when a save or an onboarding scan supplies the address.
        key={current.website || scannedUrl}
        defaultUrl={current.website || scannedUrl}
        scan={scanWebsiteAction}
        onScanned={({ url, draft }) => showDraft(url, draft)}
        buttonLabel={review ? "Scan Again" : "Read My Website"}
        helper="Your homepage is enough. We also open linked schedule, pricing, FAQ and contact pages."
      />

      {state.status !== "idle" && !review ? (
        <p
          role="status"
          aria-live="polite"
          className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-success"}
        >
          {state.message}
        </p>
      ) : null}

      {nothingNew ? (
        <EmptyState title="Nothing new to add">
          Everything we found on {review.url} already matches your settings
          {review.skipped.offerings + review.skipped.faqs > 0
            ? ", including trial classes and questions you already have"
            : ""}
          .
        </EmptyState>
      ) : null}

      {review && !nothingNew ? (
        <>
          {review.fields.length > 0 ? (
            <section className="flex flex-col gap-3" aria-labelledby="import-fields">
              <h3 id="import-fields" className="text-sm font-semibold">
                School details, pricing and branding
              </h3>
              <ul className="divide-y divide-border border-y border-border">
                {review.fields.map((field, index) => {
                  const inputId = `import-field-${field.key}`;
                  return (
                    <li key={field.key} className="flex flex-col gap-2 py-3">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          checked={field.selected}
                          onChange={(event) =>
                            update((draft) => {
                              const target = draft.fields[index];
                              if (target) target.selected = event.target.checked;
                            })
                          }
                        />
                        {field.label}
                        {field.current ? <Badge tone="warning">Replaces yours</Badge> : null}
                      </label>
                      {field.current ? (
                        <p className="text-xs text-pretty whitespace-pre-wrap text-muted-foreground">
                          Now:{" "}
                          {field.key === "timezone" ? formatTimezone(field.current) : field.current}
                        </p>
                      ) : null}
                      {MULTILINE_FIELDS.has(field.key) ? (
                        <Textarea
                          id={inputId}
                          aria-label={`Suggested ${field.label.toLowerCase()}`}
                          rows={field.key === "pricing" ? 6 : 3}
                          value={field.suggested}
                          disabled={!field.selected}
                          onChange={(event) =>
                            update((draft) => {
                              const target = draft.fields[index];
                              if (target) target.suggested = event.target.value;
                            })
                          }
                        />
                      ) : (
                        <Input
                          id={inputId}
                          aria-label={`Suggested ${field.label.toLowerCase()}`}
                          value={field.suggested}
                          disabled={!field.selected}
                          spellCheck={field.key === "name" || field.key === "address"}
                          onChange={(event) =>
                            update((draft) => {
                              const target = draft.fields[index];
                              if (target) target.suggested = event.target.value;
                            })
                          }
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {review.offerings.length > 0 ? (
            <section className="flex flex-col gap-3" aria-labelledby="import-offerings">
              <h3 id="import-offerings" className="text-sm font-semibold">
                New trial classes
              </h3>
              <p className="text-xs text-muted-foreground">
                Each class time is added to your weekly schedule with {DEFAULT_CLASS_CAPACITY}{" "}
                spots. Edit details and spots afterwards in Trial classes and Schedule.
              </p>
              <ul className="divide-y divide-border border-y border-border">
                {review.offerings.map((offering, index) => (
                  <li key={offering.name} className="flex flex-col gap-1 py-3">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={offering.selected}
                        onChange={(event) =>
                          update((draft) => {
                            const target = draft.offerings[index];
                            if (target) target.selected = event.target.checked;
                          })
                        }
                      />
                      {offering.name}
                      <span className="font-normal text-muted-foreground">
                        ·{" "}
                        {offering.minimumAge === "" && offering.maximumAge === ""
                          ? "Ages not stated"
                          : formatAgeRange(
                              offering.minimumAge === "" ? null : Number(offering.minimumAge),
                              offering.maximumAge === "" ? null : Number(offering.maximumAge),
                            )}
                      </span>
                    </label>
                    {offering.description ? (
                      <p className="text-sm text-pretty text-muted-foreground">
                        {offering.description}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {offering.classTimes.length === 0
                        ? "No weekly times found. Add them in Schedule."
                        : offering.classTimes
                            .map(
                              (time) =>
                                `${DAY_NAMES[time.dayOfWeek]?.slice(0, 3)} ${formatStart(time.startTime)} (${formatDuration(time.durationMinutes)})`,
                            )
                            .join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {review.faqs.length > 0 ? (
            <section className="flex flex-col gap-3" aria-labelledby="import-faqs">
              <h3 id="import-faqs" className="text-sm font-semibold">
                New questions and answers
              </h3>
              <ul className="divide-y divide-border border-y border-border">
                {review.faqs.map((faq, index) => (
                  <li key={faq.question} className="flex flex-col gap-1 py-3">
                    <label className="flex items-start gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-primary"
                        checked={faq.selected}
                        onChange={(event) =>
                          update((draft) => {
                            const target = draft.faqs[index];
                            if (target) target.selected = event.target.checked;
                          })
                        }
                      />
                      {faq.question}
                    </label>
                    <p className="pl-6 text-sm text-pretty text-muted-foreground">{faq.answer}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <Separator />
          <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center">
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                disabled={pending || selectedCount(review) === 0}
                aria-busy={pending || undefined}
                onClick={apply}
              >
                {pending ? "Saving…" : `Save Selected (${selectedCount(review)})`}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setReview(null)}
              >
                Discard
              </Button>
            </div>
            <SectionStatus
              state={state}
              pending={pending}
              dirty={false}
              idleHint={`Suggestions from ${review.url}. Check them before saving.`}
            />
          </div>
        </>
      ) : null}

      {failures.length > 0 ? (
        <Callout tone="warning" title="Not saved">
          <ul className="list-disc pl-4">
            {failures.map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        </Callout>
      ) : null}
    </div>
  );
}
