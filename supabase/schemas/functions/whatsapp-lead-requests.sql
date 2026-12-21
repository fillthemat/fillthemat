-- Platform-owned consent step: the assistant gathers a Lead Request; only the
-- prospect's "Share my details" button turns it into a lead and owner email.
-- p_consent false records "No thanks" and shares nothing.
CREATE FUNCTION public.answer_whatsapp_lead_request(
    p_school_id uuid, p_conversation_id uuid, p_generation timestamptz,
    p_wa_id text, p_phone_number_id text, p_wamid text, p_inbound_id uuid,
    p_inbound_text text, p_reply_id uuid, p_reply_message_id text,
    p_request_id uuid, p_consent boolean, p_owner_daily_limit integer, p_now timestamptz
)
RETURNS TABLE (already_committed boolean, outcome text, lead_id uuid,
    reply_message_id uuid, reply_text text, delivery_ids uuid[])
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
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
$$;

REVOKE ALL ON FUNCTION public.answer_whatsapp_lead_request(uuid, uuid, timestamptz, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.answer_whatsapp_lead_request(uuid, uuid, timestamptz, text, text, text, uuid, text, uuid, text, uuid, boolean, integer, timestamptz) TO service_role;
