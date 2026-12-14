"use client";

import { useId, useState, useTransition } from "react";
import type { ScanResult, SiteDraft } from "@/lib/website-import/scan";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const SCAN_ERRORS: Record<Extract<ScanResult, { status: "error" }>["code"], string> = {
  invalid_url: "Enter your website address, such as tigerdojo.com.",
  blocked_address: "That address is not a public website.",
  unreachable: "We could not open that website. Check the address and try again.",
  not_html: "That address is not a web page. Use your homepage address.",
  nothing_found: "We read the site but found no school details. You can fill them in by hand.",
};

/** Website address plus a button that reads the site and hands back a draft. */
export function WebsiteScanField({
  defaultUrl = "",
  scan,
  onScanned,
  buttonLabel = "Fill From Website",
  helper,
  name,
}: {
  defaultUrl?: string;
  scan: (url: string) => Promise<ScanResult>;
  onScanned: (result: { url: string; draft: SiteDraft; pagesRead: number }) => void;
  buttonLabel?: string;
  helper?: string;
  /** Also submit the address with a surrounding form. */
  name?: string;
}) {
  const id = useId();
  const [url, setUrl] = useState(defaultUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = () => {
    setError(null);
    startTransition(async () => {
      const result = await scan(url);
      if (result.status === "error") setError(SCAN_ERRORS[result.code]);
      else onScanned(result);
    });
  };

  return (
    <Field data-invalid={error != null}>
      <FieldLabel htmlFor={id}>Your website</FieldLabel>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          name={name}
          // Not type="url": owners type "tigerdojo.com", which would block the onboarding form.
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="tigerdojo.com…"
          value={url}
          aria-invalid={error != null}
          onChange={(event) => setUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (url.trim() && !pending) run();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={pending || url.trim() === ""}
          aria-busy={pending || undefined}
          onClick={run}
        >
          {pending ? "Reading Your Site…" : buttonLabel}
        </Button>
      </div>
      {pending ? (
        <FieldDescription role="status" aria-live="polite">
          Reading your homepage and pages like schedule, pricing and FAQ. This can take up to a
          minute.
        </FieldDescription>
      ) : helper ? (
        <FieldDescription>{helper}</FieldDescription>
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}
