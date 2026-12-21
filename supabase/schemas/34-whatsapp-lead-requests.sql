-- A Lead Request the assistant gathered on WhatsApp, waiting for the prospect's
-- consent. It becomes a lead only when they tap "Share my details".
CREATE TABLE public.whatsapp_lead_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL
        CONSTRAINT whatsapp_lead_requests_school_id_fk REFERENCES public.schools(id) ON DELETE CASCADE,
    conversation_id uuid NOT NULL,
    contact_name text NOT NULL,
    participant_name text,
    participant_age integer
        CONSTRAINT whatsapp_lead_requests_age CHECK (participant_age IS NULL OR participant_age BETWEEN 0 AND 99),
    trial_offering_id uuid,
    stated_need text,
    state public.whatsapp_lead_request_state DEFAULT 'pending' NOT NULL,
    lead_id uuid,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_lead_requests_school_id_id UNIQUE (school_id, id),
    CONSTRAINT whatsapp_lead_requests_conversation_fk FOREIGN KEY (school_id, conversation_id) REFERENCES public.conversations(school_id, id) ON DELETE CASCADE,
    CONSTRAINT whatsapp_lead_requests_offering_fk FOREIGN KEY (school_id, trial_offering_id) REFERENCES public.trial_offerings(school_id, id) ON DELETE SET NULL (trial_offering_id),
    CONSTRAINT whatsapp_lead_requests_lead_fk FOREIGN KEY (school_id, lead_id) REFERENCES public.leads(school_id, id) ON DELETE SET NULL (lead_id)
);

-- Cover school-scoped foreign keys.
CREATE INDEX wa_lead_requests_school_conversation_idx ON public.whatsapp_lead_requests (school_id, conversation_id);
CREATE INDEX wa_lead_requests_school_offering_idx ON public.whatsapp_lead_requests (school_id, trial_offering_id);
CREATE INDEX wa_lead_requests_school_lead_idx ON public.whatsapp_lead_requests (school_id, lead_id);

CREATE UNIQUE INDEX whatsapp_lead_requests_active_pending ON public.whatsapp_lead_requests USING btree (conversation_id) WHERE state = 'pending';

CREATE TRIGGER whatsapp_lead_requests_set_updated_at
BEFORE UPDATE ON public.whatsapp_lead_requests
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.whatsapp_lead_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.whatsapp_lead_requests FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.whatsapp_lead_requests to authenticated;

CREATE POLICY whatsapp_lead_requests_select_own_school
on public.whatsapp_lead_requests
FOR SELECT
TO authenticated
USING (
    school_id = (
        SELECT s.school_id
        FROM public.school_settings s
        WHERE s.owner_user_id = (SELECT auth.uid())
    )
);
