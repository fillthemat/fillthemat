"use client";

import { MessageCircle } from "lucide-react";
import Script from "next/script";
import { useEffect, useRef, useState, useTransition } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Callout } from "../ui/controls";
import { completeWhatsAppSignup, updateWhatsAppPopup } from "../whatsapp-actions";

type FacebookSdk = {
  init: (options: { appId: string; version: string; xfbml: boolean }) => void;
  login: (
    callback: (response: { authResponse?: { code?: string } }) => void,
    options: Record<string, unknown>,
  ) => void;
};
declare global {
  interface Window {
    FB?: FacebookSdk;
  }
}
const signupEvent = z.object({
  type: z.literal("WA_EMBEDDED_SIGNUP"),
  event: z.enum(["FINISH", "CANCEL", "ERROR"]),
  data: z.object({ waba_id: z.string(), phone_number_id: z.string() }).partial().optional(),
});
type Attempt = { code?: string; wabaId?: string; phoneNumberId?: string; submitted?: boolean };
// Meta posts the signup result before the login callback runs. If it has not
// arrived shortly after, Meta skipped the WhatsApp steps (e.g. the app cannot
// onboard businesses yet), so stop waiting instead of hanging on "popup".
const SIGNUP_RESULT_GRACE_MS = 5_000;

export function WhatsAppSection({
  appId,
  configId,
  apiVersion,
  configured,
  eligible,
  connection,
  business,
}: {
  appId: string | null;
  configId: string | null;
  apiVersion: string;
  configured: boolean;
  eligible: boolean;
  connection: {
    state: string;
    display_phone_number: string | null;
    failure_code: string | null;
    registeringStale: boolean;
  } | null;
  business: { name: string; email: string; website: string; country: string };
}) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const attempt = useRef<Attempt | null>(null);

  function failPopup(state: "cancelled" | "popup-failed", reason?: string) {
    if (!attempt.current || attempt.current.submitted) return;
    attempt.current = null;
    setBusy(false);
    setMessage(
      reason ??
        (state === "cancelled"
          ? "Signup cancelled. You can retry."
          : "Popup failed. Please retry."),
    );
    startTransition(async () => {
      try {
        await updateWhatsAppPopup(state);
      } catch {
        setMessage("Could not save signup state. Please retry.");
      }
    });
  }

  function completeIfReady() {
    const current = attempt.current;
    if (!current || current.submitted || !current.code || !current.wabaId || !current.phoneNumberId)
      return;
    current.submitted = true;
    const input = {
      code: current.code,
      wabaId: current.wabaId,
      phoneNumberId: current.phoneNumberId,
    };
    setMessage("Registering your number…");
    startTransition(async () => {
      try {
        const result = await completeWhatsAppSignup(input);
        setMessage(
          result.ok
            ? "Your WhatsApp assistant is live."
            : `Connection failed (${result.code}). Please retry.`,
        );
      } catch {
        setMessage("Connection failed. Please retry.");
      } finally {
        attempt.current = null;
        setBusy(false);
      }
    });
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (!["https://www.facebook.com", "https://web.facebook.com"].includes(event.origin)) return;
      if (!attempt.current || attempt.current.submitted) return;
      let payload: unknown = event.data;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }
      const parsed = signupEvent.safeParse(payload);
      if (!parsed.success) return;
      if (parsed.data.event === "CANCEL") return failPopup("cancelled");
      if (parsed.data.event === "ERROR") return failPopup("popup-failed");
      attempt.current.wabaId = parsed.data.data?.waba_id;
      attempt.current.phoneNumberId = parsed.data.data?.phone_number_id;
      completeIfReady();
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  function connect() {
    if (!window.FB || busy) return;
    const current: Attempt = {};
    attempt.current = current;
    setBusy(true);
    setMessage("Complete signup in the Meta popup.");
    startTransition(async () => {
      try {
        await updateWhatsAppPopup("popup");
      } catch {
        failPopup("popup-failed");
      }
    });
    try {
      window.FB.login(
        (response) => {
          if (attempt.current !== current || current.submitted) return;
          const code = response.authResponse?.code;
          window.setTimeout(() => {
            if (attempt.current !== current || current.submitted) return;
            if (code) {
              failPopup(
                "popup-failed",
                "Meta closed without connecting a WhatsApp number. Please retry.",
              );
            } else {
              failPopup("cancelled");
            }
          }, SIGNUP_RESULT_GRACE_MS);
          // CANCEL/ERROR messages carry the reason; the login callback does not.
          if (!code) return;
          current.code = code;
          completeIfReady();
        },
        {
          config_id: configId,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {
              business: {
                name: business.name,
                email: business.email,
                website: business.website,
                address: { country: business.country },
              },
              phone: {
                displayName: business.name,
                category: "EDU",
                description: `Trial classes at ${business.name}`,
              },
            },
            featureType: "",
            sessionInfoVersion: "3",
          },
        },
      );
    } catch {
      failPopup("popup-failed");
    }
  }

  return (
    <div className="flex max-w-2xl flex-col items-start gap-5">
      {configured && eligible ? (
        <Script
          src="https://connect.facebook.net/en_US/sdk.js"
          onReady={() => {
            if (appId && window.FB) {
              window.FB.init({ appId, version: apiVersion, xfbml: false });
              setReady(true);
            }
          }}
          onError={() => setMessage("Meta's SDK could not load. Refresh to retry.")}
        />
      ) : null}
      <ConnectionStatus
        state={connection?.state ?? "off"}
        phone={connection?.display_phone_number ?? null}
        stale={connection?.registeringStale ?? false}
      />
      {connection?.failure_code ? (
        <Callout>Connection needs attention: {connection.failure_code}. You can retry.</Callout>
      ) : null}
      {!eligible ? (
        <Callout>Your school must be approved and published before connecting WhatsApp.</Callout>
      ) : null}
      {!configured ? (
        <Callout>
          WhatsApp signup is not configured. Ask Fill the Mat to configure the Meta app and
          encryption key.
        </Callout>
      ) : null}
      <Button
        onClick={connect}
        disabled={
          !eligible ||
          !configured ||
          !ready ||
          busy ||
          pending ||
          connection?.state === "live" ||
          (connection?.state === "registering" && !connection.registeringStale)
        }
      >
        {busy ? "Connecting…" : "Connect WhatsApp"}
      </Button>
      {busy ? (
        <Button variant="outline" onClick={() => failPopup("cancelled")} disabled={pending}>
          Cancel Signup
        </Button>
      ) : null}
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {message}
      </p>
    </div>
  );
}

const STATUS: Record<string, { label: string; detail: string; tone: "live" | "busy" | "off" }> = {
  live: {
    label: "Live",
    detail: "Families can message this number and book a trial class.",
    tone: "live",
  },
  registering: {
    label: "Connecting",
    detail: "Meta is registering your number. This usually takes a minute.",
    tone: "busy",
  },
  popup: { label: "Waiting for Meta", detail: "Finish signup in the Meta window.", tone: "busy" },
  failed: {
    label: "Not connected",
    detail: "The last attempt failed. You can retry.",
    tone: "off",
  },
  "popup-failed": {
    label: "Not connected",
    detail: "The Meta window closed early. You can retry.",
    tone: "off",
  },
  cancelled: {
    label: "Not connected",
    detail: "Signup was cancelled. You can retry.",
    tone: "off",
  },
};
const OFF = {
  label: "Not connected",
  detail: "Connect a WhatsApp Business number and your agent answers families there too.",
  tone: "off" as const,
};

function ConnectionStatus({
  state,
  phone,
  stale,
}: {
  state: string;
  phone: string | null;
  stale: boolean;
}) {
  const status =
    state === "registering" && stale
      ? {
          label: "Not connected",
          detail: "Connecting took too long. You can retry.",
          tone: "off" as const,
        }
      : (STATUS[state] ?? OFF);
  return (
    <div className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-full",
          status.tone === "live"
            ? "bg-success/15 text-success"
            : "bg-secondary text-muted-foreground",
        )}
      >
        <MessageCircle className="size-6" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {phone ?? "WhatsApp"}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
              status.tone === "live"
                ? "bg-success/15 text-success"
                : status.tone === "busy"
                  ? "bg-warning/15 text-warning"
                  : "bg-secondary text-muted-foreground",
            )}
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {status.label}
          </span>
        </p>
        <p className="text-sm text-muted-foreground">{status.detail}</p>
      </div>
    </div>
  );
}
