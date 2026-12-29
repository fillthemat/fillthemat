"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useEffect, useRef, useState } from "react";
import { BookingConfirmationForm, type ConfirmationValues } from "./booking-confirmation-form";
import { readLandingSessionToken } from "./landing-session";

export type BookingOffering = {
  id: string;
  name: string;
  description: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  active: boolean;
};

type Slot = {
  slotId: string;
  localDateLabel: string;
  localTimeLabel: string;
  remaining: number;
};

/** The answer to one class times request, kept with the URL that asked for it. */
type SlotLookup = { url: string; slots: Slot[] | null };

/**
 * A trial offering and slot the assistant proposed. Book Trial starts with
 * them selected.
 */
export type ProposedTrial = {
  offeringId: string;
  slotId: string;
  offeringName: string;
};

export function BookingFlow({
  slug,
  schoolName,
  location,
  offerings,
  proposedTrial,
  initialOfferingId,
  preview = false,
}: {
  slug: string;
  schoolName: string;
  location: string | null;
  offerings: BookingOffering[];
  proposedTrial?: ProposedTrial | null;
  /** A class the family picked on the page, preselected when nothing was proposed. */
  initialOfferingId?: string;
  preview?: boolean;
}) {
  const [offeringId, setOfferingId] = useState(
    proposedTrial?.offeringId ?? initialOfferingId ?? "",
  );
  const [age, setAge] = useState("");
  const [participantName, setParticipantName] = useState("");
  const [lookup, setLookup] = useState<SlotLookup | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [slotId, setSlotId] = useState(proposedTrial?.slotId ?? "");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationValues | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [leadSent, setLeadSent] = useState(false);

  const activeOfferings = offerings.filter((offering) => offering.active);
  const selected = activeOfferings.find((offering) => offering.id === offeringId);

  const slotsUrl =
    offeringId && age !== ""
      ? `/api/slots?slug=${encodeURIComponent(slug)}&offeringId=${encodeURIComponent(offeringId)}&age=${encodeURIComponent(age)}${preview ? "&preview=1" : ""}`
      : null;
  // Only an answer for the class and age on screen counts, never an older one.
  const current = lookup?.url === slotsUrl ? lookup : null;
  const slots = current?.slots ?? [];
  const slot = slots.find((row) => row.slotId === slotId);
  const lookupFailed = current?.slots === null;
  const noMatch = current?.slots?.length === 0;

  useEffect(() => {
    if (!slotsUrl) return;
    const controller = new AbortController();
    void (async () => {
      let found: Slot[] | null = null;
      try {
        const response = await fetch(slotsUrl, { signal: controller.signal });
        if (response.ok) found = ((await response.json()) as { slots: Slot[] }).slots;
      } catch {
        // Shown below as a failed lookup, unless a newer one replaced this.
      }
      if (!controller.signal.aborted) setLookup({ url: slotsUrl, slots: found });
    })();
    return () => controller.abort();
  }, [slotsUrl, attempt]);

  if (done) {
    return (
      <p className="rounded-2xl border border-brand/40 bg-brand-soft p-5 font-semibold">{done}</p>
    );
  }

  if (confirmation) {
    return (
      <BookingConfirmationForm
        values={confirmation}
        onBooked={({ offeringName, whenLabel, preview: savedAsPreview }) =>
          setDone(
            savedAsPreview
              ? `Preview booking saved for ${offeringName} on ${whenLabel}. It is marked Preview on your dashboard; cancel it there to free the seat.`
              : `You're booked for ${offeringName} on ${whenLabel}. Check email for details.`,
          )
        }
      />
    );
  }

  function openConfirmation() {
    if (!selected || !slot) return;
    setConfirmation({
      schoolName,
      slug,
      offeringId: selected.id,
      offeringName: selected.name,
      slotId: slot.slotId,
      whenLabel: `${slot.localDateLabel} at ${slot.localTimeLabel}`,
      location,
      participantName,
      participantAge: Number(age),
      contactName,
      contactEmail,
      contactPhone,
      preview,
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-sm">
      <h2 className="text-lg font-extrabold tracking-tight">Book a trial class</h2>
      <select
        aria-label="Trial class"
        value={offeringId}
        onChange={(event) => setOfferingId(event.target.value)}
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      >
        <option value="">Select a trial</option>
        {activeOfferings.map((offering) => (
          <option key={offering.id} value={offering.id}>
            {offering.name}
          </option>
        ))}
      </select>
      <input
        value={participantName}
        onChange={(event) => setParticipantName(event.target.value)}
        placeholder="Participant name"
        aria-label="Participant name"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <input
        value={age}
        onChange={(event) => setAge(event.target.value)}
        type="number"
        min={0}
        max={99}
        placeholder="Age in years"
        aria-label="Age in years"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      {slotsUrl && !current ? <p role="status">Checking class times…</p> : null}
      {lookupFailed ? (
        <div role="alert" className="flex flex-col items-start gap-2 rounded-xl bg-secondary p-4">
          <p>We couldn’t load class times. Try again, or contact the school directly.</p>
          <button
            type="button"
            onClick={() => {
              setLookup(null);
              setAttempt((count) => count + 1);
            }}
            className="min-h-10 font-bold underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : null}
      {slots.length > 0 ? (
        <select
          aria-label="Trial time"
          value={slot ? slotId : ""}
          onChange={(event) => setSlotId(event.target.value)}
          className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
        >
          <option value="">Select a time</option>
          {slots.map((slot) => (
            <option key={slot.slotId} value={slot.slotId}>
              {slot.localDateLabel} at {slot.localTimeLabel} ({slot.remaining} left)
            </option>
          ))}
        </select>
      ) : null}
      {noMatch && !leadSent ? (
        <LeadForm
          slug={slug}
          offeringId={offeringId || undefined}
          onSent={() => setLeadSent(true)}
        />
      ) : null}
      {leadSent ? <p role="status">Thanks. The school will follow up.</p> : null}
      <input
        value={contactName}
        onChange={(event) => setContactName(event.target.value)}
        placeholder="Adult contact name"
        aria-label="Adult contact name"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <input
        value={contactEmail}
        onChange={(event) => setContactEmail(event.target.value)}
        type="email"
        placeholder="Email"
        aria-label="Email"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <input
        value={contactPhone}
        onChange={(event) => setContactPhone(event.target.value)}
        placeholder="Phone"
        aria-label="Phone"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <button
        type="button"
        onClick={openConfirmation}
        disabled={!selected || !slot || !participantName || age === ""}
        className="h-12 rounded-full bg-primary font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
      >
        Review booking
      </button>
    </div>
  );
}

const LEAD_ERRORS: Record<string, string> = {
  invalid: "Check your name, email and phone number, then try again.",
  verification_failed: "Please complete the security check again, then retry.",
  rate_limited: "The school has reached its limit for new requests. Contact the school directly.",
};
const LEAD_ERROR_FALLBACK =
  "We couldn’t confirm that your details were sent. Try again, or contact the school directly.";

async function leadError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return LEAD_ERRORS[body?.error ?? ""] ?? LEAD_ERROR_FALLBACK;
}

function LeadForm({
  slug,
  offeringId,
  onSent,
}: {
  slug: string;
  offeringId?: string;
  onSent: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [need, setNeed] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const turnstile = useRef<TurnstileInstance | undefined>(undefined);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    let failure: string | null = LEAD_ERROR_FALLBACK;
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          schoolSlug: slug,
          contact: { name, email, phone },
          participantName: "",
          statedNeed: need,
          offeringId,
          turnstileToken: token,
          landingSessionToken: readLandingSessionToken(slug),
        }),
      });
      failure = response.ok ? null : await leadError(response);
    } catch {
      // The request never got an answer; the fallback message says so.
    }
    setPending(false);
    if (failure === null) {
      onSent();
      return;
    }
    setError(failure);
    // Each token verifies once, so a retry needs a new one.
    setToken("");
    turnstile.current?.reset();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 rounded-xl bg-secondary p-4">
      <p>No matching trial time is open. Leave your details and the school will follow up.</p>
      <input
        required
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Name"
        aria-label="Name"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <input
        required
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Email"
        aria-label="Email"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <input
        required
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        placeholder="Phone"
        aria-label="Phone"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      <textarea
        value={need}
        onChange={(event) => setNeed(event.target.value)}
        placeholder="What are you looking for?"
        aria-label="What are you looking for?"
        className="h-12 w-full rounded-xl border border-input bg-secondary px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
      />
      {siteKey ? (
        <Turnstile
          ref={turnstile}
          siteKey={siteKey}
          onSuccess={setToken}
          onExpire={() => setToken("")}
          onError={() => setToken("")}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || !token}
        className="h-12 rounded-full bg-primary font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
      >
        {pending ? "Sending…" : "Contact me"}
      </button>
    </form>
  );
}
