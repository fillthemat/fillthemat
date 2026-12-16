import { cn } from "@/lib/utils";

/**
 * The Fill the Mat mark: a mat seen from above, its centre circle lit in
 * signal orange. Decorative; pair it with the wordmark or a label.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" opacity="0.14" />
      <rect
        x="2.75"
        y="2.75"
        width="18.5"
        height="18.5"
        rx="4.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="4.25" fill="var(--brand)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-extrabold tracking-tight", className)}>
      <LogoMark />
      <span>
        Fill the <span className="text-brand">Mat</span>
      </span>
    </span>
  );
}
