-- Claims one web chat Turn, or returns why not: 'ip_limit' when this client IP
-- used its hourly or daily Turns (across all schools), 'school_limit' when the
-- school used its daily Turns. Owner preview Turns count toward the IP limits
-- only. Rows older than a day are pruned here, so no job is needed.
CREATE FUNCTION public.claim_web_turn(
    p_school_id uuid, p_ip_hash text, p_preview boolean, p_now timestamptz,
    p_ip_hourly integer, p_ip_daily integer, p_school_daily integer
)
RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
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
$$;

REVOKE ALL ON FUNCTION public.claim_web_turn(uuid, text, boolean, timestamptz, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_web_turn(uuid, text, boolean, timestamptz, integer, integer, integer) TO service_role;
