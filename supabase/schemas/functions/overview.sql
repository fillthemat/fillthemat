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
              -- 'failed' is still being retried. Old failures drop off, as nothing clears them.
              AND e.state IN ('dead', 'bounced', 'complained')
              AND e.created_at >= p_now - interval '30 days'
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
