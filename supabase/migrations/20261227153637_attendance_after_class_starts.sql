SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.validate_owner_booking_transition()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
    IF current_user <> 'authenticated' OR NEW.status = OLD.status THEN RETURN NEW; END IF;
    IF NEW.status IN ('showed', 'no_show') AND OLD.status IN ('booked', 'showed', 'no_show')
       AND OLD.start_at <= now() THEN
        RETURN NEW;
    END IF;
    IF NEW.status = 'cancelled' AND OLD.status = 'booked' AND OLD.start_at > now() THEN
        NEW.cancelled_at := now();
        NEW.ics_sequence := OLD.ics_sequence + 1;
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'invalid_booking_status_change' USING ERRCODE = '22023';
END;
$function$;
