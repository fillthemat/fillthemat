SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.get_overview_metrics (
  p_school_id uuid,
  p_now       timestamp with time zone DEFAULT now()
)
  RETURNS TABLE (
    upcoming_bookings            integer,
    leads                        integer,
    eligible_bookings            integer,
    converted_sessions           integer,
    chat_assisted_booking_events integer,
    active_trial_classes         integer,
    active_class_times           integer,
    failed_emails                integer
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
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
$function$;
