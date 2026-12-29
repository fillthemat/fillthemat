SET local check_function_bodies = off;

DROP FUNCTION "public"."commit_whatsapp_turn"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, text, jsonb, jsonb, timestamp WITH time zone);

CREATE TABLE "public"."whatsapp_lead_requests" (
  "id"                uuid    NOT NULL DEFAULT gen_random_uuid(),
  "school_id"         uuid    NOT NULL,
  "conversation_id"   uuid    NOT NULL,
  "contact_name"      text    NOT NULL,
  "participant_name"  text,
  "participant_age"   integer,
  "trial_offering_id" uuid,
  "stated_need"       text,
  CONSTRAINT "whatsapp_lead_requests_age" CHECK (((participant_age IS NULL) OR ((participant_age >= 0) AND (participant_age <= 99)))),
  CONSTRAINT "whatsapp_lead_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "whatsapp_lead_requests_school_id_id" UNIQUE (school_id, id)
);

ALTER TABLE "public"."whatsapp_lead_requests"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."whatsapp_lead_requests" FROM "anon";

CREATE TYPE "public"."whatsapp_lead_request_state" AS ENUM (
  'pending',
  'shared',
  'declined',
  'expired',
  'superseded'
);

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD COLUMN "state" public.whatsapp_lead_request_state NOT NULL DEFAULT 'pending'::public.whatsapp_lead_request_state;

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD COLUMN "lead_id" uuid;

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD COLUMN "expires_at" timestamp WITH time zone NOT NULL;

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD COLUMN "updated_at" timestamp WITH time zone NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.answer_whatsapp_lead_request (
  p_school_id         uuid,
  p_conversation_id   uuid,
  p_generation        timestamp with time zone,
  p_wa_id             text,
  p_phone_number_id   text,
  p_wamid             text,
  p_inbound_id        uuid,
  p_inbound_text      text,
  p_reply_id          uuid,
  p_reply_message_id  text,
  p_request_id        uuid,
  p_consent           boolean,
  p_owner_daily_limit integer,
  p_now               timestamp with time zone
)
  RETURNS TABLE (
    already_committed boolean,
    outcome           text,
    lead_id           uuid,
    reply_message_id  uuid,
    reply_text        text,
    delivery_ids      uuid[]
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
    v_hash text := encode(sha256(convert_to('wa:' || p_wa_id, 'UTF8')), 'hex');
    v_request public.whatsapp_lead_requests;
    v_lead public.leads;
    v_school_name text;
    v_owner_email text;
    v_delivery uuid;
BEGIN
    -- Same lock order as Turn supersession: conversation, then request.
    PERFORM 1 FROM public.conversations c JOIN public.whatsapp_connections s ON s.school_id = c.school_id
        JOIN public.schools school ON school.id = c.school_id
    WHERE c.id = p_conversation_id AND c.school_id = p_school_id AND c.wa_id_hash = v_hash
        AND c.ended_at IS NULL AND c.generating_at = p_generation
        AND s.phone_number_id = p_phone_number_id AND s.state = 'live'
        AND school.approved_at IS NOT NULL AND school.published_at IS NOT NULL FOR UPDATE OF c;
    IF NOT FOUND THEN RAISE EXCEPTION 'generation_or_scope_lost' USING ERRCODE = '22023'; END IF;
    delivery_ids := '{}';
    IF EXISTS (SELECT 1 FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
        WHERE c.school_id = p_school_id AND c.wa_id_hash = v_hash AND m.message_id = p_wamid) THEN
        already_committed := true;
        outcome := 'already_committed';
        RETURN NEXT;
        RETURN;
    END IF;
    already_committed := false;
    SELECT name INTO STRICT v_school_name FROM public.school_profiles WHERE school_id = p_school_id;
    SELECT * INTO v_request FROM public.whatsapp_lead_requests
    WHERE id = p_request_id AND school_id = p_school_id AND conversation_id = p_conversation_id FOR UPDATE;
    outcome := 'expired';
    reply_text := 'That request has expired or was replaced, so nothing was shared. If you''d still like '
        || v_school_name || ' to contact you, just ask again.';
    PERFORM public.append_web_message(p_school_id, p_conversation_id, p_generation,
        p_inbound_id, p_wamid, 'user', jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_inbound_text)), 'complete', p_now);
    IF v_request.id IS NOT NULL AND v_request.state = 'pending' AND v_request.expires_at > p_now THEN
        IF NOT p_consent THEN
            UPDATE public.whatsapp_lead_requests SET state = 'declined' WHERE id = v_request.id;
            outcome := 'declined';
            reply_text := 'No problem, I haven''t shared your details. Is there anything else I can help with?';
        ELSE
            -- Same owner email budget as web leads (recipientQuotaExceeded),
            -- serialized so concurrent consents cannot both pass the count.
            SELECT nullif(btrim(notification_email), '') INTO STRICT v_owner_email
            FROM public.school_settings WHERE school_id = p_school_id;
            PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
                'owner-lead-quota:' || p_school_id::text, 0));
            IF v_owner_email IS NOT NULL AND (SELECT count(*) FROM public.email_deliveries
                WHERE school_id = p_school_id AND recipient = v_owner_email
                AND created_at >= p_now - interval '24 hours') >= p_owner_daily_limit THEN
                outcome := 'rate_limited';
                reply_text := v_school_name || ' can''t take more contact requests today, so nothing was shared. '
                    || 'Please try again tomorrow or contact them directly.';
            ELSE
                v_lead := public.create_lead(p_school_id, v_request.contact_name, p_wa_id, 'whatsapp',
                    encode(sha256(convert_to('wa:whatsapp-landing:' || p_wa_id, 'UTF8')), 'hex'), NULL,
                    v_request.participant_name, v_request.participant_age,
                    v_request.trial_offering_id, v_request.stated_need);
                UPDATE public.conversations SET contact_id = coalesce(contact_id, v_lead.contact_id)
                WHERE id = p_conversation_id;
                UPDATE public.whatsapp_lead_requests SET state = 'shared', lead_id = v_lead.id
                WHERE id = v_request.id;
                lead_id := v_lead.id;
                outcome := 'shared';
                reply_text := 'Thanks! I''ve shared your name, WhatsApp number and request with '
                    || v_school_name || ' so they can get back to you.';
            END IF;
        END IF;
    ELSIF v_request.state = 'pending' AND v_request.expires_at <= p_now THEN
        UPDATE public.whatsapp_lead_requests SET state = 'expired' WHERE id = v_request.id;
    END IF;
    IF outcome IN ('shared', 'declined') THEN
        reply_message_id := public.append_web_message(p_school_id, p_conversation_id, p_generation,
            p_reply_id, p_reply_message_id, 'assistant', jsonb_build_array(jsonb_build_object('type', 'text', 'text', reply_text)), 'complete', p_now);
        v_delivery := public.enqueue_whatsapp_delivery(p_school_id, p_wa_id, p_phone_number_id,
            'wa-consent-reply/' || p_wamid, p_body => reply_text,
            p_window_expires_at => p_now + interval '24 hours', p_now => p_now);
    ELSE
        -- Failure responses are notices, not assistant transcript rows.
        v_delivery := public.enqueue_whatsapp_delivery(p_school_id, p_wa_id, p_phone_number_id,
            'wa-notice/' || p_wa_id || '/' || p_wamid, p_body => reply_text,
            p_window_expires_at => p_now + interval '24 hours', p_now => p_now);
    END IF;
    IF v_delivery IS NOT NULL THEN delivery_ids := array_append(delivery_ids, v_delivery); END IF;
    RETURN NEXT;
END;
$function$;

REVOKE ALL
  ON FUNCTION "public"."answer_whatsapp_lead_request"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamp
    WITH time zone)
  FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.commit_whatsapp_turn (
  p_school_id        uuid,
  p_conversation_id  uuid,
  p_generation       timestamp with time zone,
  p_wa_id            text,
  p_phone_number_id  text,
  p_wamid            text,
  p_inbound_id       uuid,
  p_inbound_text     text,
  p_reply_id         uuid,
  p_reply_message_id text,
  p_reply_text       text,
  p_reply_chunks     jsonb,
  p_effect           jsonb,
  p_now              timestamp with time zone
)
  RETURNS TABLE (
    already_committed boolean,
    reply_message_id  uuid,
    lead_request_id   uuid,
    delivery_ids      uuid[]
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
    v_hash text := encode(sha256(convert_to('wa:' || p_wa_id, 'UTF8')), 'hex');
    v_kind text := p_effect->>'kind';
    v_intent_id uuid;
    v_request_id uuid;
    v_delivery uuid;
    v_deliveries uuid[] := '{}';
    v_chunk text;
    v_slot text;
    v_index integer := 0;
BEGIN
    PERFORM 1 FROM public.conversations c JOIN public.whatsapp_connections s ON s.school_id = c.school_id
        JOIN public.schools school ON school.id = c.school_id
    WHERE c.id = p_conversation_id AND c.school_id = p_school_id AND c.wa_id_hash = v_hash
        AND c.ended_at IS NULL AND c.generating_at = p_generation
        AND s.phone_number_id = p_phone_number_id AND s.state = 'live'
        AND school.approved_at IS NOT NULL AND school.published_at IS NOT NULL FOR UPDATE OF c;
    IF NOT FOUND THEN RAISE EXCEPTION 'generation_or_scope_lost' USING ERRCODE = '22023'; END IF;
    IF v_kind IS NULL OR v_kind NOT IN ('reply', 'booking_intent', 'lead_request') THEN
        RAISE EXCEPTION 'invalid_prepared_effect' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
        WHERE c.school_id = p_school_id AND c.wa_id_hash = v_hash AND m.message_id = p_wamid) THEN
        already_committed := true;
        delivery_ids := '{}';
        RETURN NEXT;
        RETURN;
    END IF;
    already_committed := false;
    PERFORM public.append_web_message(p_school_id, p_conversation_id, p_generation,
        p_inbound_id, p_wamid, 'user', jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_inbound_text)), 'complete', p_now);
    IF v_kind = 'booking_intent' THEN
        -- Slot IDs encode window UUID | start timestamp as base64url. Validate
        -- tenant/offering scope here; confirmation rechecks live availability.
        v_slot := convert_from(decode(translate(p_effect->>'slotId', '-_', '+/') ||
            repeat('=', (4 - length(p_effect->>'slotId') % 4) % 4), 'base64'), 'UTF8');
        PERFORM split_part(v_slot, '|', 2)::timestamptz;
        PERFORM 1 FROM public.trial_windows WHERE id = split_part(v_slot, '|', 1)::uuid
            AND school_id = p_school_id AND trial_offering_id = (p_effect->>'trialOfferingId')::uuid;
        IF NOT FOUND THEN RAISE EXCEPTION 'invalid_slot_scope' USING ERRCODE = '22023'; END IF;
        UPDATE public.whatsapp_booking_intents SET state = 'superseded'
        WHERE conversation_id = p_conversation_id AND state = 'pending';
        INSERT INTO public.whatsapp_booking_intents (school_id, conversation_id, offering_id, slot_id,
            participant_name, participant_age, expires_at)
        VALUES (p_school_id, p_conversation_id, (p_effect->>'trialOfferingId')::uuid, p_effect->>'slotId',
            p_effect->>'participantName', (p_effect->>'participantAge')::integer, p_now + interval '30 minutes')
        RETURNING id INTO v_intent_id;
    ELSIF v_kind = 'lead_request' THEN
        UPDATE public.whatsapp_lead_requests SET state = 'superseded'
        WHERE conversation_id = p_conversation_id AND state = 'pending';
        INSERT INTO public.whatsapp_lead_requests (school_id, conversation_id, contact_name,
            participant_name, participant_age, trial_offering_id, stated_need, expires_at)
        VALUES (p_school_id, p_conversation_id, p_effect->>'contactName', p_effect->>'participantName',
            (p_effect->>'participantAge')::integer, (p_effect->>'trialOfferingId')::uuid,
            p_effect->>'statedNeed', p_now + interval '30 minutes')
        RETURNING id INTO v_request_id;
    END IF;
    reply_message_id := public.append_web_message(p_school_id, p_conversation_id, p_generation,
        p_reply_id, p_reply_message_id, 'assistant',
        CASE WHEN p_reply_text = '' THEN '[]'::jsonb ELSE
            jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_reply_text)) END, 'complete', p_now);
    IF v_kind = 'booking_intent' THEN
        v_delivery := public.enqueue_whatsapp_delivery(p_school_id, p_wa_id, p_phone_number_id,
            'wa-confirm/' || p_wamid,
            p_body => p_reply_text,
            p_buttons => jsonb_build_array(
                jsonb_build_object('id', 'confirm_booking:' || v_intent_id, 'title', 'Confirm booking'),
                jsonb_build_object('id', 'choose_another_time', 'title', 'Choose another time')),
            p_window_expires_at => p_now + interval '24 hours', p_now => p_now);
        IF v_delivery IS NOT NULL THEN v_deliveries := array_append(v_deliveries, v_delivery); END IF;
    ELSIF v_kind = 'lead_request' THEN
        v_delivery := public.enqueue_whatsapp_delivery(p_school_id, p_wa_id, p_phone_number_id,
            'wa-consent/' || p_wamid,
            p_body => p_reply_text,
            p_buttons => jsonb_build_array(
                jsonb_build_object('id', 'share_contact:' || v_request_id, 'title', 'Share my details'),
                jsonb_build_object('id', 'decline_contact:' || v_request_id, 'title', 'No thanks')),
            p_window_expires_at => p_now + interval '24 hours', p_now => p_now);
        IF v_delivery IS NOT NULL THEN v_deliveries := array_append(v_deliveries, v_delivery); END IF;
    ELSE
        IF jsonb_typeof(p_reply_chunks) IS DISTINCT FROM 'array'
            OR (jsonb_array_length(p_reply_chunks) = 0 AND p_reply_text <> '') THEN
            RAISE EXCEPTION 'reply_chunks_required' USING ERRCODE = '22023';
        END IF;
        FOR v_chunk IN SELECT jsonb_array_elements_text(p_reply_chunks) LOOP
            IF v_chunk IS NULL OR btrim(v_chunk) = '' THEN
                RAISE EXCEPTION 'invalid_reply_chunk' USING ERRCODE = '22023';
            END IF;
            v_delivery := public.enqueue_whatsapp_delivery(p_school_id, p_wa_id, p_phone_number_id,
                'wa-reply/' || p_wamid || '/' || v_index, p_body => v_chunk,
                p_window_expires_at => p_now + interval '24 hours', p_now => p_now);
            IF v_delivery IS NOT NULL THEN v_deliveries := array_append(v_deliveries, v_delivery); END IF;
            v_index := v_index + 1;
        END LOOP;
    END IF;
    lead_request_id := v_request_id;
    delivery_ids := v_deliveries;
    RETURN NEXT;
END;
$function$;

REVOKE ALL
  ON FUNCTION "public"."commit_whatsapp_turn"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, text, jsonb, jsonb, timestamp WITH time zone)
  FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.expire_ended_conversation_intents()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
    UPDATE public.whatsapp_booking_intents SET state = 'expired'
    WHERE conversation_id = NEW.id AND state = 'pending';
    UPDATE public.whatsapp_lead_requests SET state = 'expired'
    WHERE conversation_id = NEW.id AND state = 'pending';
    RETURN NEW;
END;
$function$;

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD CONSTRAINT "whatsapp_lead_requests_conversation_fk" FOREIGN KEY (school_id, conversation_id) REFERENCES public.conversations(school_id, id) ON DELETE CASCADE;

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD CONSTRAINT "whatsapp_lead_requests_lead_fk" FOREIGN KEY (school_id, lead_id) REFERENCES public.leads(school_id, id) ON DELETE SET NULL (lead_id);

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD CONSTRAINT "whatsapp_lead_requests_offering_fk" FOREIGN KEY (school_id, trial_offering_id) REFERENCES public.trial_offerings(school_id, id) ON DELETE
    SET NULL (trial_offering_id);

ALTER TABLE "public"."whatsapp_lead_requests"
  ADD CONSTRAINT "whatsapp_lead_requests_school_id_fk" FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE;

CREATE INDEX wa_lead_requests_school_conversation_idx ON public.whatsapp_lead_requests USING btree (school_id, conversation_id);

CREATE INDEX wa_lead_requests_school_lead_idx ON public.whatsapp_lead_requests USING btree (school_id, lead_id);

CREATE INDEX wa_lead_requests_school_offering_idx ON public.whatsapp_lead_requests USING btree (school_id, trial_offering_id);

CREATE UNIQUE INDEX whatsapp_lead_requests_active_pending ON public.whatsapp_lead_requests USING btree (conversation_id)
  WHERE (state = 'pending'::public.whatsapp_lead_request_state);

CREATE TRIGGER whatsapp_lead_requests_set_updated_at
  BEFORE UPDATE ON public.whatsapp_lead_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "whatsapp_lead_requests_select_own_school" ON "public"."whatsapp_lead_requests"
  FOR SELECT
  TO "authenticated"
  USING ((school_id = ( SELECT s.school_id
   FROM public.school_settings s
  WHERE (s.owner_user_id = ( SELECT auth.uid() AS uid)))));

REVOKE ALL
  ON FUNCTION "public"."answer_whatsapp_lead_request"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamp
    WITH time zone)
  FROM "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."answer_whatsapp_lead_request"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamp
    WITH time zone)
  TO "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."answer_whatsapp_lead_request"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamp
    WITH time zone)
  TO "service_role";

REVOKE ALL
  ON FUNCTION "public"."commit_whatsapp_turn"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, text, jsonb, jsonb, timestamp WITH time zone)
  FROM "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."commit_whatsapp_turn"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, text, jsonb, jsonb, timestamp WITH time zone)
  TO "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."commit_whatsapp_turn"(uuid, uuid, timestamp WITH time zone, text, text, text, uuid, text, uuid, text, text, jsonb, jsonb, timestamp WITH time zone)
  TO "service_role";

REVOKE ALL ON TABLE "public"."whatsapp_lead_requests" FROM "authenticated";

GRANT SELECT ON TABLE "public"."whatsapp_lead_requests" TO "authenticated";

REVOKE ALL ON TABLE "public"."whatsapp_lead_requests" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."whatsapp_lead_requests" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."whatsapp_lead_requests" TO "service_role";
