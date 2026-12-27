import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CancelBookingButton } from "@/components/dashboard/cancel-booking-button";
import { EmptyPanel } from "@/components/dashboard/empty-panel";
import {
  bookingStatusVariant,
  formatBookingStatus,
  formatBookingWhen,
  formatEmailState,
} from "@/components/dashboard/format";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { sectionHref } from "../settings/sections";
import { updateAttendanceAction } from "./actions";
import { loadBookings } from "./queries";

const FILTERS = [
  {
    id: "upcoming",
    label: "Upcoming",
    href: "/dashboard/bookings?filter=upcoming",
  },
  { id: "past", label: "Past", href: "/dashboard/bookings?filter=past" },
  { id: "all", label: "All", href: "/dashboard/bookings?filter=all" },
] as const;

function resolveStatus(value: unknown): "booked" | null {
  return value === "booked" ? "booked" : null;
}

function resolvePage(value: unknown): number {
  return typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { filter = "upcoming" } = params;
  const activeFilter = FILTERS.some((item) => item.id === filter) ? filter : "upcoming";
  const statusFilter = resolveStatus(params.status);
  const now = new Date();
  const page = activeFilter === "upcoming" ? 1 : resolvePage(params.page);
  const { bookings: rows, hasOlder } = await loadBookings(activeFilter, statusFilter, now, page);
  const pageHref = (target: number) =>
    `/dashboard/bookings?${new URLSearchParams({
      filter: activeFilter,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(target > 1 ? { page: String(target) } : {}),
    })}`;
  // Marking attendance under the Booked only filter can empty a later page.
  if (page > 1 && rows.length === 0) redirect(pageHref(1));

  const emptyLabel = statusFilter
    ? activeFilter === "upcoming"
      ? "No upcoming booked reservations."
      : activeFilter === "past"
        ? "No past booked reservations."
        : "No booked reservations."
    : activeFilter === "upcoming"
      ? "No upcoming bookings."
      : activeFilter === "past"
        ? "No past bookings."
        : "No bookings yet.";

  return (
    <main id="main-content" className="flex flex-col gap-4">
      <PageHeader
        title="Bookings"
        description="Trial classes families have booked. Mark who showed up after each class."
      />
      <nav aria-label="Booking filters" className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full border border-border bg-card p-1">
          {FILTERS.map((item) => {
            const current = item.id === activeFilter;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none md:min-h-8",
                  current
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        {statusFilter ? (
          <p className="flex items-center gap-2 text-sm">
            <Badge variant="outline">Booked only</Badge>
            <Button asChild variant="link" size="sm">
              <Link
                href={`/dashboard/bookings?filter=${activeFilter}`}
                aria-label="Remove Booked only filter"
              >
                Clear
              </Link>
            </Button>
          </p>
        ) : null}
      </nav>

      {rows.length === 0 ? (
        <EmptyPanel
          icon={CalendarCheck}
          title={emptyLabel}
          description="Trial classes booked from your public page or by your agent show up here."
          action={
            activeFilter === "past" ? undefined : (
              <Button asChild variant="outline" size="sm">
                <Link href={sectionHref("schedule")}>Check Your Schedule</Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card px-4 md:hidden">
            {rows.map((booking) => (
              <li key={booking.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-pretty">
                      {booking.participant_name_snapshot} ({booking.participant_age_snapshot})
                    </p>
                    <p className="text-sm text-pretty">{booking.offering_name_snapshot}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBookingWhen(new Date(booking.start_at), booking.timezone_snapshot)}
                    </p>
                  </div>
                  <StatusBadges status={booking.status} preview={booking.is_preview} />
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-border pt-2 text-xs">
                  <dt className="text-muted-foreground">Contact</dt>
                  <dd className="min-w-0 text-right">
                    <ContactLine
                      name={booking.contact_name_snapshot}
                      email={booking.contact_email_snapshot}
                      phone={booking.contact_phone_snapshot}
                    />
                  </dd>
                  <dt className="text-muted-foreground">Confirmation email</dt>
                  <dd className="text-right">
                    {formatEmailState(booking.email_deliveries[0]?.state)}
                  </dd>
                </dl>
                <BookingActions
                  id={booking.id}
                  status={booking.status}
                  startAt={new Date(booking.start_at)}
                  now={now}
                  layout="card"
                />
              </li>
            ))}
          </ul>

          <div className="hidden rounded-lg border border-border bg-card px-2 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Participant</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Confirmation email</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatBookingWhen(new Date(booking.start_at), booking.timezone_snapshot)}
                    </TableCell>
                    <TableCell className="font-medium text-pretty">
                      {booking.participant_name_snapshot} ({booking.participant_age_snapshot})
                    </TableCell>
                    <TableCell className="text-pretty">{booking.offering_name_snapshot}</TableCell>
                    <TableCell>
                      <StatusBadges status={booking.status} preview={booking.is_preview} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <ContactLine
                        name={booking.contact_name_snapshot}
                        email={booking.contact_email_snapshot}
                        phone={booking.contact_phone_snapshot}
                        stacked
                      />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatEmailState(booking.email_deliveries[0]?.state)}
                    </TableCell>
                    <TableCell>
                      <BookingActions
                        id={booking.id}
                        status={booking.status}
                        startAt={new Date(booking.start_at)}
                        now={now}
                        className="flex-nowrap"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {page > 1 || hasOlder ? (
        <nav aria-label="Booking pages" className="flex justify-center gap-2">
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page - 1)}>Newer bookings</Link>
            </Button>
          ) : null}
          {hasOlder ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page + 1)}>Older bookings</Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}

function StatusBadges({ status, preview }: { status: string; preview: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge variant={bookingStatusVariant(status)}>
        {/* A live booking gets the accent dot; past states stay quiet. */}
        {status === "booked" ? (
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
        ) : null}
        {formatBookingStatus(status)}
      </Badge>
      {/* Owner test bookings from the preview page, kept out of overview metrics. */}
      {preview ? <Badge variant="outline">Preview</Badge> : null}
    </span>
  );
}

/** `stacked` puts the email under the name, so table rows stay short. */
function ContactLine({
  name,
  email,
  phone = null,
  stacked = false,
}: {
  name: string;
  email: string | null;
  phone?: string | null;
  stacked?: boolean;
}) {
  const links = [
    email ? { href: `mailto:${email}`, label: email } : null,
    phone ? { href: `tel:${phone.replace(/[^\d+]/g, "")}`, label: phone } : null,
  ].filter((link): link is { href: string; label: string } => link != null);
  return (
    <span className={cn(stacked && "flex flex-col gap-0.5")}>
      <span className={cn(stacked && "text-foreground")}>{name}</span>
      {links.map((link) => (
        <span key={link.href}>
          {stacked ? null : " · "}
          <a
            href={link.href}
            className="wrap-break-word whitespace-nowrap underline-offset-4 hover:underline"
          >
            {link.label}
          </a>
        </span>
      ))}
    </span>
  );
}

function BookingActions({
  id,
  status,
  startAt,
  now,
  className,
  layout = "row",
}: {
  id: string;
  status: string;
  startAt: Date;
  now: Date;
  className?: string;
  /**
   * "row" keeps a table row's actions on one line. "card" gives the phone
   * card two even attendance buttons and sets Cancel apart, so a coach
   * marking attendance between classes can't hit it by accident.
   */
  layout?: "row" | "card";
}) {
  // Once a class starts, attendance replaces Cancel. The database enforces the same split.
  const started = startAt <= now;
  const canAttend = status !== "cancelled" && started;
  const canCancel = status === "booked" && !started;
  if (!canAttend && !canCancel) return null;

  if (layout === "card") {
    return (
      <div className={cn("flex flex-col gap-2", className)}>
        {canAttend ? (
          <div className="grid grid-cols-2 gap-2 **:[button]:w-full">
            <AttendanceButton id={id} status="showed" label="Showed" />
            <AttendanceButton id={id} status="no_show" label="No-show" />
          </div>
        ) : null}
        {canCancel ? (
          <div className="flex justify-end [&>form:not(:has(button))]:hidden">
            <CancelBookingButton bookingId={id} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {canAttend ? (
        <>
          <form action={updateAttendanceAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="showed" />
            <Button type="submit" variant="outline" size="sm">
              Showed
            </Button>
          </form>
          <form action={updateAttendanceAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="no_show" />
            <Button type="submit" variant="outline" size="sm">
              No-show
            </Button>
          </form>
        </>
      ) : null}
      {canCancel ? <CancelBookingButton bookingId={id} /> : null}
    </div>
  );
}

function AttendanceButton({
  id,
  status,
  label,
}: {
  id: string;
  status: "showed" | "no_show";
  label: string;
}) {
  return (
    <form action={updateAttendanceAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant="outline" size="sm">
        {label}
      </Button>
    </form>
  );
}
