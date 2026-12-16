"use client";

import { startOAuth } from "@/lib/auth/start-oauth";
import { cn } from "@/lib/utils";

export function ContinueWithFacebook({
  next = "/dashboard",
  className,
}: {
  next?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => startOAuth("facebook", next)}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-colors hover:bg-foreground/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
        <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07" />
      </svg>
      Continue with Facebook
    </button>
  );
}
