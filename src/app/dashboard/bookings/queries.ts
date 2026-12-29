import "server-only";
import { requireSchool } from "@/lib/auth/current-school";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 50;

/** Past and All grow for as long as a school is open, so they load one page at a time. */
export async function loadBookings(
  filter: string,
  status: "booked" | null,
  now: Date,
  page: number,
) {
  const { school } = await requireSchool();
  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(
      "id, status, start_at, timezone_snapshot, participant_name_snapshot, participant_age_snapshot, offering_name_snapshot, contact_name_snapshot, contact_email_snapshot, contact_phone_snapshot, is_preview, email_deliveries(state, created_at)",
    )
    .eq("school_id", school.id)
    // The page shows the family's confirmation, not owner notices, reminders or cancellations.
    .eq("email_deliveries.kind", "prospect_confirmation")
    .order("start_at", { ascending: false })
    // Families in the same class share a start time; the ID keeps pages stable.
    .order("id")
    .order("created_at", { referencedTable: "email_deliveries", ascending: false })
    .limit(1, { referencedTable: "email_deliveries" });

  if (filter === "upcoming") query = query.gte("start_at", now.toISOString());
  if (filter === "past") query = query.lt("start_at", now.toISOString());
  if (status) query = query.eq("status", status);

  // Upcoming is bounded by the two-week booking window, and paging it would
  // hide the next class behind later ones.
  if (filter !== "upcoming") {
    const offset = (page - 1) * PAGE_SIZE;
    // One extra row shows whether an older page exists.
    query = query.range(offset, offset + PAGE_SIZE);
  }

  const { data, error } = await query;
  if (error) throw error;
  if (filter === "upcoming") return { bookings: data, hasOlder: false };
  return { bookings: data.slice(0, PAGE_SIZE), hasOlder: data.length > PAGE_SIZE };
}
