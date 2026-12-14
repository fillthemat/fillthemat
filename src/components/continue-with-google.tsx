"use client";

import { startOAuth } from "@/lib/auth/start-oauth";

export function ContinueWithGoogle({ next = "/dashboard" }: { next?: string }) {
  return (
    <button
      type="button"
      onClick={() => startOAuth("google", next)}
      className="inline-flex h-9 items-center justify-center rounded-full border border-page-500 px-4 text-xs font-medium text-page-400"
    >
      Continue with Google
    </button>
  );
}
