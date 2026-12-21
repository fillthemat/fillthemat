-- Application objects live in public, which already exists in Supabase.
CREATE SCHEMA IF NOT EXISTS public;

-- Data API roles may use declared objects, never install their own triggers or
-- routines. Trigger-only write policies rely on this boundary.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

CREATE TYPE public.booking_status AS ENUM ('booked', 'showed', 'no_show', 'cancelled');
CREATE TYPE public.conversation_end_reason AS ENUM ('inactivity', 'message_limit');
CREATE TYPE public.cron_result AS ENUM ('success', 'error');
CREATE TYPE public.email_kind AS ENUM (
    'prospect_confirmation', 'booking_reminder', 'booking_cancellation',
    'owner_booking', 'owner_cancellation', 'owner_lead', 'owner_whatsapp_confirmation_failed',
    'owner_weekly_report'
);
CREATE TYPE public.email_state AS ENUM ('pending', 'claimed', 'sent', 'failed', 'delivered', 'bounced', 'complained', 'dead');
CREATE TYPE public.message_completion AS ENUM ('complete', 'streaming', 'aborted', 'error');
CREATE TYPE public.whatsapp_booking_intent_state AS ENUM ('pending', 'confirmed', 'expired', 'superseded');
CREATE TYPE public.whatsapp_lead_request_state AS ENUM ('pending', 'shared', 'declined', 'expired', 'superseded');
CREATE TYPE public.whatsapp_delivery_state AS ENUM ('pending', 'claimed', 'sent', 'delivered', 'read', 'failed', 'dead');
CREATE TYPE public.whatsapp_job_state AS ENUM ('pending', 'claimed', 'done', 'failed', 'dead');
CREATE TYPE public.whatsapp_send_outcome AS ENUM ('accepted', 'unknown', 'rejected');
