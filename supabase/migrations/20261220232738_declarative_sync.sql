SET local check_function_bodies = off;

CREATE TABLE "public"."web_turn_claims" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "school_id"  uuid                     NOT NULL,
  "ip_hash"    text                     NOT NULL,
  "preview"    boolean                  NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  CONSTRAINT "web_turn_claims_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."web_turn_claims"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."web_turn_claims" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.claim_web_turn (
  p_school_id    uuid,
  p_ip_hash      text,
  p_preview      boolean,
  p_now          timestamp with time zone,
  p_ip_hourly    integer,
  p_ip_daily     integer,
  p_school_daily integer
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
    -- Serialize claims per IP, then per school, so concurrent Turns can't
    -- all read the same count. Always this order: no lock cycles.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('web-turn-ip:' || p_ip_hash, 0));
    IF NOT p_preview THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('web-turn-school:' || p_school_id::text, 0));
    END IF;
    DELETE FROM public.web_turn_claims WHERE created_at < p_now - interval '1 day';
    IF (SELECT count(*) FROM public.web_turn_claims
        WHERE ip_hash = p_ip_hash AND created_at > p_now - interval '1 hour') >= p_ip_hourly
       OR (SELECT count(*) FROM public.web_turn_claims
        WHERE ip_hash = p_ip_hash AND created_at > p_now - interval '1 day') >= p_ip_daily THEN
        RETURN 'ip_limit';
    END IF;
    IF NOT p_preview AND (SELECT count(*) FROM public.web_turn_claims
        WHERE school_id = p_school_id AND NOT preview AND created_at > p_now - interval '1 day') >= p_school_daily THEN
        RETURN 'school_limit';
    END IF;
    INSERT INTO public.web_turn_claims (school_id, ip_hash, preview, created_at)
    VALUES (p_school_id, p_ip_hash, p_preview, p_now);
    RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."claim_web_turn"(uuid, text, boolean, timestamp WITH time zone, integer, integer, integer) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."web_turn_claims"
  ADD CONSTRAINT "web_turn_claims_school_id_fk" FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE;

CREATE INDEX web_turn_claims_created_idx ON public.web_turn_claims USING btree (created_at);

CREATE INDEX web_turn_claims_ip_idx ON public.web_turn_claims USING btree (ip_hash, created_at);

CREATE INDEX web_turn_claims_school_idx ON public.web_turn_claims USING btree (school_id, created_at);

REVOKE ALL ON FUNCTION "public"."claim_web_turn"(uuid, text, boolean, timestamp WITH time zone, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_web_turn"(uuid, text, boolean, timestamp WITH time zone, integer, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_web_turn"(uuid, text, boolean, timestamp WITH time zone, integer, integer, integer) TO "service_role";

REVOKE ALL ON SEQUENCE "public"."web_turn_claims_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."web_turn_claims_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."web_turn_claims_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."web_turn_claims_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."web_turn_claims_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."web_turn_claims_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."web_turn_claims_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."web_turn_claims_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."web_turn_claims" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."web_turn_claims" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."web_turn_claims" TO "service_role";
