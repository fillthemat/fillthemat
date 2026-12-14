"use client";

import { startOAuth } from "@/lib/auth/start-oauth";

export function ContinueWithFacebook({ next = "/dashboard" }: { next?: string }) {
  return (
    <button
      type="button"
      onClick={() => startOAuth("facebook", next)}
      className="inline-flex h-11 items-center justify-center rounded-full border border-foreground px-5 text-sm font-medium text-foreground"
    >
      Continue with Facebook
    </button>
  );
}
