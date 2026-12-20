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
