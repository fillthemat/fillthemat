-- One row per web chat Turn accepted for the model, kept for a day. It bounds
-- what an unauthenticated visitor can spend: /api/chat claims a Turn before
-- calling the model, per client IP and per school (see claim_web_turn).
CREATE TABLE public.web_turn_claims (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    school_id uuid NOT NULL
        CONSTRAINT web_turn_claims_school_id_fk REFERENCES public.schools(id) ON DELETE CASCADE,
    ip_hash text NOT NULL,
    preview boolean NOT NULL,
    created_at timestamp with time zone NOT NULL
);

CREATE INDEX web_turn_claims_ip_idx ON public.web_turn_claims (ip_hash, created_at);
CREATE INDEX web_turn_claims_school_idx ON public.web_turn_claims (school_id, created_at);
CREATE INDEX web_turn_claims_created_idx ON public.web_turn_claims (created_at);

ALTER TABLE public.web_turn_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.web_turn_claims FROM PUBLIC, anon, authenticated;
