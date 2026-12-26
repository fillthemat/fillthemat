SET local check_function_bodies = off;

ALTER TABLE "public"."contacts"
  DROP CONSTRAINT "contacts_school_phone";

CREATE OR REPLACE FUNCTION public.book_trial (
  p_school_id          uuid,
  p_offering_id        uuid,
  p_window_id          uuid,
  p_start_at           timestamp with time zone,
  p_idempotency_key    text,
  p_contact_name       text,
  p_phone              text,
  p_participant_name   text,
  p_participant_age    integer,
  p_email              text                     DEFAULT NULL::text,
  p_landing_token_hash text                     DEFAULT NULL::text,
  p_resume_token_hash  text                     DEFAULT NULL::text,
  p_conversation_id    uuid                     DEFAULT NULL::uuid,
  p_now                timestamp with time zone DEFAULT now(),
  p_preview_owner_id   uuid                     DEFAULT NULL::uuid
)
  RETURNS TABLE (
    booking    public.bookings,
    idempotent boolean
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
    v_booking public.bookings;
    v_school public.schools;
    v_profile public.school_profiles;
    v_offering public.trial_offerings;
    v_window public.trial_windows;
    v_occurrence public.trial_occurrences;
    v_contact_id uuid;
    v_participant_id uuid;
    v_landing_id uuid;
    v_conversation_id uuid;
    v_notification_email text;
    v_local timestamp;
    v_email text := nullif(lower(btrim(p_email)), '');
    v_name text := btrim(p_participant_name);
    v_constraint text;
BEGIN
    -- Serialize retries even when they select different occurrences.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
        'book-trial:' || p_school_id::text || ':' || p_idempotency_key, 0));
    SELECT * INTO v_booking FROM public.bookings
    WHERE school_id = p_school_id AND idempotency_key = p_idempotency_key;
    IF FOUND THEN RETURN QUERY SELECT v_booking, true; RETURN; END IF;
    SELECT * INTO v_school FROM public.schools WHERE id = p_school_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'school_not_public'; END IF;
    IF p_preview_owner_id IS NULL THEN
        IF v_school.approved_at IS NULL OR v_school.published_at IS NULL THEN
            RAISE EXCEPTION 'school_not_public';
        END IF;
    ELSIF NOT EXISTS (
        SELECT 1 FROM public.school_settings
        WHERE school_id = p_school_id AND owner_user_id = p_preview_owner_id
    ) THEN
        RAISE EXCEPTION 'school_not_public';
    END IF;
    SELECT * INTO v_profile FROM public.school_profiles WHERE school_id = p_school_id;
    SELECT * INTO v_offering FROM public.trial_offerings
    WHERE id = p_offering_id AND school_id = p_school_id AND active;
    IF NOT FOUND OR p_participant_age IS NULL OR p_participant_age NOT BETWEEN 0 AND 99
        OR p_participant_age < v_offering.minimum_age OR p_participant_age > v_offering.maximum_age THEN
        RAISE EXCEPTION 'ineligible';
    END IF;
    -- Owner capacity propagation locks the window before its occurrences too.
    SELECT * INTO v_window FROM public.trial_windows
    WHERE id = p_window_id AND school_id = p_school_id AND trial_offering_id = p_offering_id AND active
    FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_slot'; END IF;
    v_local := p_start_at AT TIME ZONE v_school.timezone;
    -- Change these lead/horizon limits together with MIN_LEAD_MINUTES and
    -- SLOT_HORIZON_DAYS in src/lib/schedule/constants.ts.
    -- At DST fall-back both UTC instants of a repeated wall-clock hour pass
    -- this check; listOpenSlots offers only date-fns-tz's chosen instant.
    -- Trusted SQL callers must use offered slots to avoid that duplicate hour.
    IF p_start_at IS NULL OR p_start_at < p_now + interval '120 minutes'
        OR p_start_at > p_now + interval '14 days'
        OR extract(dow FROM v_local) <> v_window.day_of_week
        OR v_local::time <> time '00:00' + v_window.start_minute * interval '1 minute' THEN
        RAISE EXCEPTION 'slot_unavailable';
    END IF;
    INSERT INTO public.trial_occurrences
        (school_id, trial_window_id, trial_offering_id, start_at, end_at, capacity)
    VALUES (p_school_id, p_window_id, p_offering_id, p_start_at,
        p_start_at + v_window.duration_minutes * interval '1 minute', v_window.capacity)
    ON CONFLICT (trial_window_id, start_at) DO NOTHING;
    SELECT * INTO STRICT v_occurrence FROM public.trial_occurrences
    WHERE school_id = p_school_id AND trial_window_id = p_window_id AND start_at = p_start_at FOR UPDATE;
    IF v_occurrence.booked_count >= v_occurrence.capacity THEN RAISE EXCEPTION 'slot_unavailable'; END IF;
    IF v_email IS NOT NULL THEN
        INSERT INTO public.contacts (school_id, email, name, phone)
        VALUES (p_school_id, v_email, btrim(p_contact_name), btrim(p_phone))
        ON CONFLICT (school_id, email) DO UPDATE SET name = excluded.name, phone = excluded.phone
        RETURNING id INTO v_contact_id;
    ELSE
        INSERT INTO public.contacts (school_id, email, name, phone)
        VALUES (p_school_id, NULL, btrim(p_contact_name), btrim(p_phone))
        ON CONFLICT (school_id, phone) WHERE email IS NULL DO UPDATE SET name = excluded.name
        RETURNING id INTO v_contact_id;
    END IF;
    INSERT INTO public.participants (school_id, contact_id, name, normalized_name)
    VALUES (p_school_id, v_contact_id, v_name, lower(regexp_replace(v_name, '\s+', ' ', 'g')))
    ON CONFLICT (contact_id, normalized_name) DO UPDATE SET name = excluded.name
    RETURNING id INTO v_participant_id;
    SELECT id INTO v_landing_id FROM public.landing_sessions
    WHERE school_id = p_school_id AND session_key_hash = p_landing_token_hash;
    UPDATE public.conversations SET contact_id = coalesce(contact_id, v_contact_id)
    WHERE school_id = p_school_id AND ended_at IS NULL AND expires_at > p_now
        AND ((p_conversation_id IS NOT NULL AND id = p_conversation_id)
            OR (p_conversation_id IS NULL AND resume_token_hash = p_resume_token_hash))
    RETURNING id INTO v_conversation_id;
    v_booking.id := gen_random_uuid();
    INSERT INTO public.bookings (
        id, school_id, contact_id, participant_id, trial_offering_id, trial_window_id,
        trial_occurrence_id, conversation_id, landing_session_id, idempotency_key,
        participant_name_snapshot, participant_age_snapshot, offering_name_snapshot,
        timezone_snapshot, start_at, end_at, location_snapshot, instructions_snapshot,
        contact_email_snapshot, contact_name_snapshot, contact_phone_snapshot, ics_uid, is_preview
    ) VALUES (
        v_booking.id, p_school_id, v_contact_id, v_participant_id, p_offering_id, p_window_id,
        v_occurrence.id, v_conversation_id, v_landing_id, p_idempotency_key,
        v_name, p_participant_age, v_offering.name, v_school.timezone, p_start_at, v_occurrence.end_at,
        nullif(concat_ws(', ', nullif(v_profile.address, ''), nullif(v_profile.city, ''), nullif(v_profile.country, '')), ''),
        nullif(concat_ws(E'\n', nullif(v_profile.access_notes, ''), nullif(v_profile.parking_notes, ''),
            nullif(coalesce(v_offering.attire, v_profile.trial_guidance), '')), ''),
        v_email, btrim(p_contact_name), btrim(p_phone), v_booking.id::text || '@fillthemat.com',
        p_preview_owner_id IS NOT NULL
    ) RETURNING * INTO v_booking;
    UPDATE public.trial_occurrences SET booked_count = booked_count + 1 WHERE id = v_occurrence.id;
    SELECT notification_email INTO STRICT v_notification_email FROM public.school_settings WHERE school_id = p_school_id;
    IF v_email IS NOT NULL THEN
        PERFORM public.enqueue_email_delivery(p_school_id, 'prospect_confirmation', v_email,
            'booking-confirmation/' || v_booking.id, v_booking.id, NULL, p_now);
    END IF;
    PERFORM public.enqueue_email_delivery(p_school_id, 'owner_booking', v_notification_email,
        'owner-booking/' || v_booking.id, v_booking.id, NULL, p_now);
    INSERT INTO public.funnel_events (school_id, booking_id, landing_session_id, conversation_id, event_type, metadata)
    VALUES (p_school_id, v_booking.id, v_landing_id, v_conversation_id, 'booking_confirmed',
        jsonb_build_object('source', CASE WHEN v_conversation_id IS NULL THEN 'direct' ELSE 'chat' END)
        || CASE WHEN p_preview_owner_id IS NULL THEN '{}'::jsonb ELSE '{"preview": true}'::jsonb END);
    RETURN QUERY SELECT v_booking, false;
EXCEPTION WHEN unique_violation THEN
    -- Roll back every effect, including contact changes and a new occurrence.
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'bookings_active_participant_occurrence' THEN RAISE EXCEPTION 'already_booked'; END IF;
    RAISE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_lead (
  p_school_id          uuid,
  p_contact_name       text,
  p_phone              text,
  p_channel            text,
  p_landing_token_hash text,
  p_email              text    DEFAULT NULL::text,
  p_participant_name   text    DEFAULT NULL::text,
  p_participant_age    integer DEFAULT NULL::integer,
  p_offering_id        uuid    DEFAULT NULL::uuid,
  p_stated_need        text    DEFAULT NULL::text
)
  RETURNS public.leads
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
    v_lead public.leads;
    v_contact_id uuid;
    v_landing_id uuid;
    v_notification_email text;
    v_email text := nullif(lower(btrim(p_email)), '');
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.schools WHERE id = p_school_id
        AND approved_at IS NOT NULL AND published_at IS NOT NULL) THEN
        RAISE EXCEPTION 'school_not_public';
    END IF;
    IF p_channel IS NULL OR p_channel NOT IN ('web', 'whatsapp') THEN
        RAISE EXCEPTION 'invalid_channel';
    END IF;
    IF p_landing_token_hash IS NULL OR p_landing_token_hash = '' THEN
        RAISE EXCEPTION 'session_required';
    END IF;
    IF v_email IS NOT NULL THEN
        INSERT INTO public.contacts (school_id, email, name, phone)
        VALUES (p_school_id, v_email, btrim(p_contact_name), btrim(p_phone))
        ON CONFLICT (school_id, email) DO UPDATE SET name = excluded.name, phone = excluded.phone
        RETURNING id INTO v_contact_id;
    ELSE
        INSERT INTO public.contacts (school_id, email, name, phone)
        VALUES (p_school_id, NULL, btrim(p_contact_name), btrim(p_phone))
        ON CONFLICT (school_id, phone) WHERE email IS NULL DO UPDATE SET name = excluded.name
        RETURNING id INTO v_contact_id;
    END IF;
    IF p_channel = 'whatsapp' THEN
        INSERT INTO public.landing_sessions (school_id, session_key_hash, utm_source)
        VALUES (p_school_id, p_landing_token_hash, 'whatsapp')
        ON CONFLICT (school_id, session_key_hash) DO UPDATE
        SET last_seen_at = now(), utm_source = 'whatsapp'
        RETURNING id INTO v_landing_id;
    ELSE
        SELECT id INTO v_landing_id FROM public.landing_sessions
        WHERE school_id = p_school_id AND session_key_hash = p_landing_token_hash;
        IF NOT FOUND THEN RAISE EXCEPTION 'session_required'; END IF;
    END IF;
    -- Composite foreign keys also reject offerings/sessions from another school.
    INSERT INTO public.leads (school_id, landing_session_id, contact_id,
        participant_name, participant_age, trial_offering_id, stated_need)
    VALUES (p_school_id, v_landing_id, v_contact_id, p_participant_name,
        p_participant_age, p_offering_id, p_stated_need)
    RETURNING * INTO v_lead;
    SELECT nullif(btrim(notification_email), '') INTO STRICT v_notification_email
    FROM public.school_settings WHERE school_id = p_school_id;
    IF v_notification_email IS NOT NULL THEN
        PERFORM public.enqueue_email_delivery(p_school_id, 'owner_lead', v_notification_email,
            'owner-lead/' || v_lead.id, NULL, v_lead.id);
    END IF;
    INSERT INTO public.funnel_events (school_id, landing_session_id, lead_id, event_type, metadata)
    VALUES (p_school_id, v_landing_id, v_lead.id, 'lead_captured',
        jsonb_build_object('hasOffering', p_offering_id IS NOT NULL) ||
        CASE WHEN p_channel = 'whatsapp' THEN jsonb_build_object('channel', 'whatsapp') ELSE '{}'::jsonb END);
    RETURN v_lead;
END;
$function$;

CREATE UNIQUE INDEX contacts_school_phone_without_email ON public.contacts USING btree (school_id, phone)
  WHERE (email IS NULL);
