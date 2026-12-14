"use client";

import { startOAuth } from "@/lib/auth/start-oauth";

export function ContinueWithFacebook({ next = "/dashboard" }: { next?: string }) {
  return (
    <button
      type="button"
      onClick={() => startOAuth("facebook", next)}
      className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background"
    >
      Continue with Facebook
    </button>
  );
}
