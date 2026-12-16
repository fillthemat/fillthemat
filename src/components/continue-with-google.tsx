"use client";

import { startOAuth } from "@/lib/auth/start-oauth";
import { cn } from "@/lib/utils";

export function ContinueWithGoogle({
  next = "/dashboard",
  className,
}: {
  next?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => startOAuth("google", next)}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-input bg-secondary px-6 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.18-2.07H12z"
        />
        <path
          fill="#34A853"
          d="M5.27 14.29l-.74.57-2.64 2.05C3.55 20.2 7.5 22.5 12 22.5c2.97 0 5.46-.98 7.28-2.65l-3.3-2.56c-.91.61-2.07.97-3.98.97-3.06 0-5.66-2.06-6.59-4.85z"
        />
        <path
          fill="#4A90E2"
          d="M1.89 7.09A10.4 10.4 0 0 0 1.5 12c0 1.7.41 3.31 1.13 4.73 0 .01 2.64-2.04 2.64-2.04A6.3 6.3 0 0 1 4.9 12c0-.92.2-1.8.56-2.6z"
        />
        <path
          fill="#FBBC05"
          d="M12 5.67c1.62 0 3.06.56 4.2 1.64l2.93-2.93C17.45 2.79 14.97 1.5 12 1.5 7.5 1.5 3.55 3.8 1.89 7.09l3.57 2.31C6.34 6.73 8.94 5.67 12 5.67z"
        />
      </svg>
      Continue with Google
    </button>
  );
}
