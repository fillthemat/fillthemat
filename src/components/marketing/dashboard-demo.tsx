import { CalendarCheck, Inbox, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A static picture of the owner's side: this week's booked trial classes and
 * a lead to call back. Illustration only; hidden from assistive tech, which
 * gets the caption instead.
 */
const BOOKINGS = [
  {
    who: "Maya (7)",
    parent: "Parent: Dana",
    what: "Kids BJJ",
    when: "Tue 4:30 PM",
    state: "Booked",
  },
  {
    who: "Chris (34)",
    parent: "Via WhatsApp",
    what: "Muay Thai",
    when: "Wed 7:00 PM",
    state: "Booked",
  },
  {
    who: "Leo (11)",
    parent: "Parent: Sam",
    what: "Youth BJJ",
    when: "Mon 5:00 PM",
    state: "Showed",
  },
];

export function DashboardDemo({ className }: { className?: string }) {
  return (
    <figure className={cn("w-full", className)}>
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-black/40"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <p className="flex items-center gap-2 text-sm font-bold">
            <CalendarCheck className="size-4 text-brand" />
            Trial classes this week
          </p>
          <p className="text-xs text-muted-foreground">3 families</p>
        </div>
        <ul className="divide-y divide-border">
          {BOOKINGS.map((booking) => (
            <li
              key={booking.who}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[1.2fr_1fr_auto]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{booking.who}</p>
                <p className="truncate text-xs text-muted-foreground">{booking.parent}</p>
              </div>
              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-sm">{booking.what}</p>
                <p className="text-xs text-muted-foreground tabular-nums">{booking.when}</p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 justify-self-end rounded-full px-2.5 py-1 text-xs font-semibold",
                  booking.state === "Showed"
                    ? "bg-success/15 text-success"
                    : "bg-brand-soft text-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    booking.state === "Showed" ? "bg-success" : "bg-brand",
                  )}
                />
                {booking.state}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3 border-t border-border bg-secondary/50 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Inbox className="size-4 shrink-0 text-brand" />
            <p className="min-w-0 truncate text-sm">
              <span className="font-semibold">New lead:</span>{" "}
              <span className="text-muted-foreground">Adult beginner, asked about evenings</span>
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">
            <Phone className="size-3" />
            Call
          </span>
        </div>
      </div>
      <figcaption className="sr-only">
        Example of the Fill the Mat dashboard: a list of this week&apos;s booked trial classes with
        each family and class time, and a new lead to call back.
      </figcaption>
    </figure>
  );
}
