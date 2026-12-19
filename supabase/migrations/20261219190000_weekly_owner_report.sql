-- Weekly owner report: owner opt-out setting, frozen report payloads on the email
-- outbox, a cron_runs counter, the shared funnel metrics function (now also used by
-- get_overview_metrics) and the service-role-only weekly enqueue.
-- Hand-written to match supabase/schemas (the pg-delta generator could not run in the
-- authoring environment); regenerate with bun run db:migrate:gen if pg-delta differs.

ALTER TYPE public.email_kind ADD VALUE IF NOT EXISTS 'owner_weekly_report';

ALTER TABLE "public"."school_settings"
  ADD COLUMN "weekly_report_enabled" boolean NOT NULL DEFAULT true;

GRANT UPDATE ("weekly_report_enabled") ON TABLE "public"."school_settings" TO "authenticated";

ALTER TABLE "public"."email_deliveries"
  ADD COLUMN "payload" jsonb;

-- Compares text: a new enum value cannot be used in the transaction that adds it.
ALTER TABLE "public"."email_deliveries"
  ADD CONSTRAINT "email_deliveries_weekly_report_payload" CHECK (
    kind::text <> 'owner_weekly_report' OR jsonb_typeof(payload) = 'object'
  );

ALTER TABLE "public"."cron_runs"
  ADD COLUMN "weekly_report_count" integer NOT NULL DEFAULT 0;

-- The one definition of the owner funnel, shared by the dashboard overview and
-- the weekly owner report so both always agree. NULL bounds mean all time.
-- Preview demand is excluded the same way everywhere: previews never qualify a
-- landing session, preview bookings carry is_preview, and preview web chats
-- belong to a preview landing session. Invoker: owners read through RLS; the
-- platform report reads through service_role.
CREATE FUNCTION public.school_funnel_metrics(
    p_school_id uuid,
    p_from timestamptz DEFAULT NULL,
    p_to timestamptz DEFAULT NULL
)
RETURNS TABLE (
    page_visits integer,
    converted_visits integer,
    web_chats integer,
    whatsapp_chats integer,
    leads integer,
    bookings integer,
    trial_classes integer,
    attended integer,
    no_shows integer,
    cancelled integer,
    unmarked integer
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    WITH visits AS (
        SELECT ls.id
        FROM public.landing_sessions ls
        WHERE ls.school_id = p_school_id
          AND ls.qualified_at IS NOT NULL
          AND (p_from IS NULL OR ls.qualified_at >= p_from)
          AND (p_to IS NULL OR ls.qualified_at < p_to)
    ),
    chats AS (
        SELECT c.wa_id_hash IS NOT NULL AS whatsapp
        FROM public.conversations c
        LEFT JOIN public.landing_sessions ls
          ON ls.school_id = c.school_id AND ls.id = c.landing_session_id
        WHERE c.school_id = p_school_id
          AND NOT coalesce(ls.is_preview, false)
          AND (p_from IS NULL OR c.created_at >= p_from)
          AND (p_to IS NULL OR c.created_at < p_to)
    ),
    classes AS (
        SELECT b.status
        FROM public.bookings b
        WHERE b.school_id = p_school_id
          AND NOT b.is_preview
          AND (p_from IS NULL OR b.start_at >= p_from)
          AND (p_to IS NULL OR b.start_at < p_to)
    )
    SELECT
        (SELECT count(*)::integer FROM visits),
        (
            SELECT count(*)::integer
            FROM visits v
            WHERE EXISTS (
                SELECT 1
                FROM public.bookings b
                WHERE b.school_id = p_school_id
                  AND b.landing_session_id = v.id
            )
        ),
        (SELECT count(*)::integer FROM chats WHERE NOT whatsapp),
        (SELECT count(*)::integer FROM chats WHERE whatsapp),
        (
            SELECT count(*)::integer
            FROM public.leads l
            WHERE l.school_id = p_school_id
              AND (p_from IS NULL OR l.created_at >= p_from)
              AND (p_to IS NULL OR l.created_at < p_to)
        ),
        (
            SELECT count(*)::integer
            FROM public.bookings b
            WHERE b.school_id = p_school_id
              AND NOT b.is_preview
              AND (p_from IS NULL OR b.created_at >= p_from)
              AND (p_to IS NULL OR b.created_at < p_to)
        ),
        (SELECT count(*)::integer FROM classes),
        (SELECT count(*)::integer FROM classes WHERE status = 'showed'),
        (SELECT count(*)::integer FROM classes WHERE status = 'no_show'),
        (SELECT count(*)::integer FROM classes WHERE status = 'cancelled'),
        (SELECT count(*)::integer FROM classes WHERE status = 'booked');
$$;

REVOKE EXECUTE ON FUNCTION public.school_funnel_metrics(uuid, timestamptz, timestamptz)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.school_funnel_metrics(uuid, timestamptz, timestamptz)
TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_overview_metrics(
    p_school_id uuid,
    p_now timestamptz DEFAULT now()
)
RETURNS TABLE (
    upcoming_bookings integer,
    leads integer,
    eligible_bookings integer,
    converted_sessions integer,
    chat_assisted_booking_events integer,
    active_trial_classes integer,
    active_class_times integer,
    failed_emails integer
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT
        (
            SELECT count(*)::integer
            FROM public.bookings b
            WHERE b.school_id = s.id
              AND b.status = 'booked'
              AND NOT b.is_preview
              AND b.start_at >= p_now
        ),
        funnel.leads,
        funnel.page_visits,
        funnel.converted_visits,
        (
            SELECT count(*)::integer
            FROM public.funnel_events fe
            WHERE fe.school_id = s.id
              AND fe.event_type = 'booking_confirmed'
              AND fe.metadata ->> 'source' = 'chat'
              AND fe.metadata ->> 'preview' IS NULL
        ),
        (
            SELECT count(*)::integer
            FROM public.trial_offerings o
            WHERE o.school_id = s.id
              AND o.active = true
        ),
        (
            SELECT count(*)::integer
            FROM public.trial_windows w
            WHERE w.school_id = s.id
              AND w.active = true
        ),
        (
            SELECT count(*)::integer
            FROM public.email_deliveries e
            WHERE e.school_id = s.id
              AND e.state = 'failed'
        )
    FROM public.schools s
    CROSS JOIN LATERAL public.school_funnel_metrics(s.id) funnel
    WHERE s.id = p_school_id
      AND s.id = (SELECT school_id FROM public.school_settings WHERE owner_user_id = (SELECT auth.uid()));
$$;

REVOKE EXECUTE ON FUNCTION public.get_overview_metrics(uuid, timestamptz)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_overview_metrics(uuid, timestamptz)
TO authenticated;

CREATE OR REPLACE FUNCTION public.update_school_profile(p_school_id uuid, p_slug text, p_timezone text, p_profile jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
    PERFORM 1 FROM public.school_settings
    WHERE school_id = p_school_id AND owner_user_id = (SELECT auth.uid()) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'school_not_found' USING ERRCODE = '42501'; END IF;
    UPDATE public.schools SET slug = p_slug, timezone = p_timezone WHERE id = p_school_id;
    UPDATE public.school_settings SET notification_email = p_profile->>'notification_email',
        weekly_report_enabled = coalesce(
            (p_profile->>'weekly_report_enabled')::boolean, weekly_report_enabled
        )
    WHERE school_id = p_school_id;
    INSERT INTO public.school_profiles (
        school_id, name, phone, website, address, city, country,
        parking_notes, access_notes, trial_guidance
    ) VALUES (
        p_school_id, p_profile->>'name', p_profile->>'phone', p_profile->>'website',
        p_profile->>'address', p_profile->>'city', coalesce(p_profile->>'country', 'US'),
        p_profile->>'parking_notes', p_profile->>'access_notes', p_profile->>'trial_guidance'
    ) ON CONFLICT (school_id) DO UPDATE SET
        name = EXCLUDED.name, phone = EXCLUDED.phone, website = EXCLUDED.website,
        address = EXCLUDED.address, city = EXCLUDED.city, country = EXCLUDED.country,
        parking_notes = EXCLUDED.parking_notes, access_notes = EXCLUDED.access_notes,
        trial_guidance = EXCLUDED.trial_guidance;
END;
$$;

-- Weekly owner report: a platform workflow run by maintenance, service_role only.
-- Reports cover the last complete Monday-to-Monday week in the school's own time
-- zone, compared with the week before. Funnel counts come from
-- school_funnel_metrics, the same definition as the dashboard overview. The
-- facts are frozen into the delivery payload, so retries render the same email;
-- the provider key is unique per school and week, so replays are no-ops.
-- Daily maintenance can catch up a missed run until Thursday, local time.
CREATE FUNCTION public.enqueue_weekly_owner_reports(p_now timestamptz DEFAULT now())
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_count integer;
BEGIN
    WITH local_weeks AS (
        SELECT s.id AS school_id, s.timezone, s.published_at,
            pg_catalog.btrim(st.notification_email) AS recipient,
            pg_catalog.date_trunc('week', p_now AT TIME ZONE s.timezone) AS local_end
        FROM public.schools s
        JOIN public.school_settings st ON st.school_id = s.id
        WHERE s.approved_at IS NOT NULL
          AND s.published_at IS NOT NULL
          AND st.weekly_report_enabled
          AND pg_catalog.btrim(st.notification_email) <> ''
    ),
    weeks AS (
        SELECT w.school_id, w.timezone, w.published_at, w.recipient,
            pg_catalog.to_char(w.local_end - interval '7 days', 'YYYY-MM-DD') AS week_label,
            (w.local_end - interval '14 days') AT TIME ZONE w.timezone AS prior_start,
            (w.local_end - interval '7 days') AT TIME ZONE w.timezone AS week_start,
            w.local_end AT TIME ZONE w.timezone AS week_end,
            w.local_end + interval '3 days' AS local_catch_up_end,
            p_now AT TIME ZONE w.timezone AS local_now
        FROM local_weeks w
    )
    INSERT INTO public.email_deliveries
        (school_id, kind, recipient, provider_idempotency_key, payload, next_attempt_at)
    SELECT w.school_id, 'owner_weekly_report', w.recipient,
        'weekly-owner-report/' || w.school_id || '/' || w.week_label,
        pg_catalog.jsonb_build_object(
            'version', 1,
            'timezone', w.timezone,
            'week_start', w.week_start,
            'week_end', w.week_end,
            'current', pg_catalog.to_jsonb(cur),
            'previous', pg_catalog.to_jsonb(prev),
            -- Leads from the week whose contact has not booked since enquiring.
            'unbooked_leads', (
                SELECT count(*)::integer
                FROM public.leads l
                WHERE l.school_id = w.school_id
                  AND l.created_at >= w.week_start AND l.created_at < w.week_end
                  AND NOT EXISTS (
                      SELECT 1 FROM public.bookings b
                      WHERE b.school_id = l.school_id
                        AND b.contact_id = l.contact_id
                        AND NOT b.is_preview
                        AND b.created_at >= l.created_at
                  )
            ),
            'active_class_times', (
                SELECT count(*)::integer
                FROM public.trial_windows tw
                JOIN public.trial_offerings o
                  ON o.school_id = tw.school_id AND o.id = tw.trial_offering_id
                WHERE tw.school_id = w.school_id AND tw.active AND o.active
            ),
            -- Active class times that ran all week, and those that got no trial.
            'weekly_class_times', (
                SELECT count(*)::integer
                FROM public.trial_windows tw
                JOIN public.trial_offerings o
                  ON o.school_id = tw.school_id AND o.id = tw.trial_offering_id
                WHERE tw.school_id = w.school_id AND tw.active AND o.active
                  AND tw.created_at < w.week_start
            ),
            'empty_class_times', (
                SELECT count(*)::integer
                FROM public.trial_windows tw
                JOIN public.trial_offerings o
                  ON o.school_id = tw.school_id AND o.id = tw.trial_offering_id
                WHERE tw.school_id = w.school_id AND tw.active AND o.active
                  AND tw.created_at < w.week_start
                  AND NOT EXISTS (
                      SELECT 1 FROM public.bookings b
                      WHERE b.school_id = tw.school_id
                        AND b.trial_window_id = tw.id
                        AND NOT b.is_preview
                        AND b.start_at >= w.week_start AND b.start_at < w.week_end
                  )
            )
        ),
        p_now
    FROM weeks w
    CROSS JOIN LATERAL public.school_funnel_metrics(w.school_id, w.week_start, w.week_end) cur
    CROSS JOIN LATERAL public.school_funnel_metrics(w.school_id, w.prior_start, w.week_start) prev
    WHERE w.published_at < w.week_end
      AND w.local_now < w.local_catch_up_end
    ON CONFLICT (provider_idempotency_key) DO NOTHING;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_weekly_owner_reports(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_weekly_owner_reports(timestamptz) TO service_role;
