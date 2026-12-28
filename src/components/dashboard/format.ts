import { formatInTimeZone } from "date-fns-tz";
import type { Database } from "@/db/types";

const BOOKING_STATUS_LABELS: Record<string, string> = {
  booked: "Booked",
  showed: "Showed",
  no_show: "No-show",
  cancelled: "Cancelled",
};

type EmailState = Database["public"]["Enums"]["email_state"];

const EMAIL_STATE_LABELS: Record<EmailState, string> = {
  pending: "Pending",
  claimed: "Sending",
  sent: "Sent",
  delivered: "Delivered",
  // "failed" is a failed attempt that will be retried; "dead" has used them all up.
  failed: "Retrying",
  dead: "Failed",
  bounced: "Bounced",
  complained: "Marked as spam",
};

export function formatBookingStatus(status: string): string {
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function formatEmailState(state: EmailState | undefined): string {
  return state ? EMAIL_STATE_LABELS[state] : "Not sent";
}

export function formatBookingWhen(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "MMM d, yyyy, h:mm a");
}

export function formatOwnerDate(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "MMM d, yyyy");
}

export function bookingStatusVariant(status: string): "outline" | "success" | "warning" | "muted" {
  if (status === "showed") return "success";
  if (status === "no_show") return "warning";
  if (status === "cancelled") return "muted";
  return "outline";
}
