import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Database } from "@/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { authSql, loadLocalEnv, requireRow } from "@/test/integration-env";
import { deletePublicSchoolOwner, seedPublicSchool } from "@/test/seed-public-school";
import type { EmailMessage } from "./dependencies";
import { sendDelivery } from "./deliveries";
import { createDueWeeklyReports } from "./maintenance";
import { weeklyReportPayloadSchema } from "./weekly-report";

vi.mock("server-only", () => ({}));
loadLocalEnv();
const sql = authSql();
const ownerId = randomUUID();
let schoolId = "";
let owner: SupabaseClient<Database>;

// A Monday afternoon in 2020. Only this school was published that early, so
// the run queues no report for any other school in the local database.
const now = new Date("2020-01-06T15:00:00Z");
// The school's week (America/New_York): Mon 30 Dec 2019 to Mon 6 Jan 2020.
const inWeek = (day: number, hour = 15) => new Date(Date.UTC(2019, 11, 30 + day, hour));
const priorWeek = (day: number) => new Date(Date.UTC(2019, 11, 23 + day, 15));
const key = () => `weekly-owner-report/${schoolId}/2019-12-30`;

beforeAll(async () => {
  const school = await seedPublicSchool(sql, {
    ownerId,
    slug: `weekly-${ownerId}`,
    name: "Weekly school",
    publishedAt: new Date("2019-12-01T00:00:00Z"),
    offerings: [{ name: "Kids BJJ" }],
  });
  schoolId = school.schoolId;
  const offering = school.offeringIds[0]!;
  const id = async (query: Promise<Array<Record<string, unknown>>>, name: string) =>
    requireRow((await query)[0], name).id as string;

  const sessions: Record<string, string> = {};
  for (const [name, qualifiedAt, preview] of [
    ["s1", inWeek(0), false],
    ["s2", inWeek(2), false],
    ["s3", inWeek(6), false],
    ["s0", priorWeek(3), false],
    ["preview", null, true],
  ] as const)
    sessions[name] = await id(
      sql`INSERT INTO public.landing_sessions (school_id, session_key_hash, qualified_at, is_preview, first_seen_at)
        VALUES (${schoolId}, ${randomUUID()}, ${qualifiedAt}, ${preview}, ${qualifiedAt ?? inWeek(1)}) RETURNING id`,
      name,
    );
  for (const [session, wa] of [
    [sessions.s1, null],
    [sessions.preview, null],
    [null, randomUUID()],
  ])
    await sql`INSERT INTO public.conversations (school_id, landing_session_id, resume_token_hash, wa_id_hash, expires_at, created_at)
      VALUES (${schoolId}, ${session ?? null}, ${randomUUID()}, ${wa ?? null}, ${inWeek(30)}, ${inWeek(1)})`;

  const contact = async (name: string, phone: string) => {
    const contactId = await id(
      sql`INSERT INTO public.contacts (school_id, name, email, phone) VALUES (${schoolId}, ${name}, ${`${name}@local.test`}, ${phone}) RETURNING id`,
      "contact",
    );
    const participantId = await id(
      sql`INSERT INTO public.participants (school_id, contact_id, name, normalized_name) VALUES (${schoolId}, ${contactId}, ${name}, ${name}) RETURNING id`,
      "participant",
    );
    return { contactId, participantId };
  };
  const booked = await contact("booked", "+15550000001");
  const waiting = await contact("waiting", "+15550000002");
  const owners = await contact("owner", "+15550000003");

  const window = async (createdAt: Date) =>
    id(
      sql`INSERT INTO public.trial_windows (school_id, trial_offering_id, day_of_week, start_minute, duration_minutes, capacity, created_at)
        VALUES (${schoolId}, ${offering}, 4, 1080, 60, 5, ${createdAt}) RETURNING id`,
      "window",
    );
  const busyWindow = await window(new Date("2019-11-01T00:00:00Z"));
  await window(new Date("2019-11-01T00:00:00Z")); // ran all week, got no trial
  await window(inWeek(3)); // added mid-week: not judged as empty
  const start = inWeek(3, 23);
  const occurrence = await id(
    sql`INSERT INTO public.trial_occurrences (school_id, trial_window_id, trial_offering_id, start_at, end_at, capacity, booked_count)
      VALUES (${schoolId}, ${busyWindow}, ${offering}, ${start}, ${new Date(start.getTime() + 3600_000)}, 5, 3) RETURNING id`,
    "occurrence",
  );
  const booking = async (
    who: { contactId: string; participantId: string },
    values: { status: string; createdAt: Date; preview?: boolean; session?: string },
  ) => {
    const bookingId = randomUUID();
    await sql`INSERT INTO public.bookings (id, school_id, contact_id, participant_id, trial_offering_id, trial_window_id, trial_occurrence_id, landing_session_id, idempotency_key, status, is_preview, participant_name_snapshot, participant_age_snapshot, offering_name_snapshot, timezone_snapshot, start_at, end_at, contact_name_snapshot, contact_phone_snapshot, ics_uid, created_at)
      VALUES (${bookingId}, ${schoolId}, ${who.contactId}, ${who.participantId}, ${offering}, ${busyWindow}, ${occurrence}, ${values.session ?? null}, ${bookingId}, ${values.status}, ${values.preview ?? false}, 'Kid', 8, 'Kids BJJ', 'America/New_York', ${start}, ${new Date(start.getTime() + 3600_000)}, 'Contact', '+15550000000', ${bookingId}, ${values.createdAt})`;
  };
  // Lead first, then a booking by the same contact: followed up.
  await sql`INSERT INTO public.leads (school_id, landing_session_id, contact_id, created_at) VALUES (${schoolId}, ${sessions.s1!}, ${booked.contactId}, ${inWeek(0, 16)})`;
  await booking(booked, { status: "showed", createdAt: inWeek(0, 17), session: sessions.s1 });
  // Booked the week before, then enquired again this week without booking.
  await booking(waiting, { status: "no_show", createdAt: priorWeek(2) });
  await sql`INSERT INTO public.leads (school_id, landing_session_id, contact_id, created_at) VALUES (${schoolId}, ${sessions.s2!}, ${waiting.contactId}, ${inWeek(2, 16)})`;
  // The owner's own preview booking is never demand.
  await booking(owners, {
    status: "booked",
    createdAt: inWeek(1),
    preview: true,
    session: sessions.preview,
  });

  const password = randomUUID();
  await sql`UPDATE auth.users SET encrypted_password = extensions.crypt(${password}, extensions.gen_salt('bf')) WHERE id = ${ownerId}`;
  owner = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await owner.auth.signInWithPassword({
    email: `weekly-${ownerId}@local.test`,
    password,
  });
  if (error) throw error;
});

afterAll(async () => {
  owner?.auth.stopAutoRefresh();
  vi.unstubAllEnvs();
  await deletePublicSchoolOwner(sql, ownerId);
  await sql.end();
});

async function deliveries() {
  const { data } = await createAdminClient()
    .from("email_deliveries")
    .select()
    .eq("provider_idempotency_key", key())
    .throwOnError();
  return data ?? [];
}

it("snapshots last week's funnel, excluding preview demand, once per school and week", async () => {
  expect(await createDueWeeklyReports(now)).toBe(1);
  // A replay later in the week is a no-op.
  expect(await createDueWeeklyReports(new Date("2020-01-08T15:00:00Z"))).toBe(0);
  const [delivery, ...rest] = await deliveries();
  expect(rest).toEqual([]);
  expect(delivery).toMatchObject({
    kind: "owner_weekly_report",
    recipient: `weekly-${ownerId}@local.test`,
    state: "pending",
  });
  const report = weeklyReportPayloadSchema.parse(delivery!.payload);
  expect(new Date(report.week_start).toISOString()).toBe("2019-12-30T05:00:00.000Z");
  expect(new Date(report.week_end).toISOString()).toBe("2020-01-06T05:00:00.000Z");
  expect(report.current).toEqual({
    page_visits: 3,
    converted_visits: 1,
    web_chats: 1,
    whatsapp_chats: 1,
    leads: 2,
    bookings: 1,
    trial_classes: 2,
    attended: 1,
    no_shows: 1,
    cancelled: 0,
    unmarked: 0,
  });
  expect(report.previous).toMatchObject({ page_visits: 1, bookings: 1, leads: 0 });
  expect(report).toMatchObject({
    unbooked_leads: 1,
    active_class_times: 3,
    weekly_class_times: 2,
    empty_class_times: 1,
  });
});

it("uses the same funnel definition as the dashboard overview", async () => {
  const { data: overview } = await owner
    .rpc("get_overview_metrics", { p_school_id: schoolId })
    .single()
    .throwOnError();
  const { data: allTime } = await createAdminClient()
    .rpc("school_funnel_metrics", { p_school_id: schoolId })
    .single()
    .throwOnError();
  expect(overview).toMatchObject({
    leads: allTime?.leads,
    eligible_bookings: allTime?.page_visits,
    converted_sessions: allTime?.converted_visits,
  });
  expect(allTime).toMatchObject({ page_visits: 4, bookings: 2 });
});

it("renders the frozen report as a plain-text owner email", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fillthemat.test");
  const sent: EmailMessage[] = [];
  const [delivery] = await deliveries();
  const result = await sendDelivery(delivery!.id, {
    now: () => now,
    transport: {
      async send(message) {
        sent.push(message);
        return { ok: true, kind: "local_noop", providerId: null };
      },
    },
  });
  expect(result).toBe("sent");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    to: `weekly-${ownerId}@local.test`,
    subject: "Weekly school last week: 1 trial booking from 3 page visits",
    idempotencyKey: key(),
  });
  expect(sent[0]!.text).toContain("Page visits: 3 (up 2 from 1)");
  expect(sent[0]!.text).toContain("Follow up with 1 lead who hasn't booked");
});

it("lets owners opt out, but not queue reports themselves", async () => {
  expect((await owner.rpc("enqueue_weekly_owner_reports", {})).error?.code).toBe("42501");
  const { error } = await owner
    .from("school_settings")
    .update({ weekly_report_enabled: false })
    .eq("school_id", schoolId);
  expect(error).toBeNull();
  await sql`DELETE FROM public.email_deliveries WHERE provider_idempotency_key = ${key()}`;
  expect(await createDueWeeklyReports(now)).toBe(0);
  expect(await deliveries()).toEqual([]);

  await sql`UPDATE public.school_settings SET weekly_report_enabled = true WHERE school_id = ${schoolId}`;
  // Too late in the week to send last week's report.
  expect(await createDueWeeklyReports(new Date("2020-01-09T15:00:00Z"))).toBe(0);
});
