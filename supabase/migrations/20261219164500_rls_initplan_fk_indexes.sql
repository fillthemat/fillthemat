-- Evaluate auth.uid() once per statement in owner SELECT policies (Supabase lint 0003),
-- and index the school-scoped foreign keys (Supabase lint 0001). Policy logic is unchanged.
-- Hand-written to match supabase/schemas; regenerate with bun run db:migrate:gen if pg-delta differs.

ALTER POLICY "bookings_select_own_school" ON "public"."bookings"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "contacts_select_own_school" ON "public"."contacts"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "conversations_select_own_school" ON "public"."conversations"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "email_deliveries_select_own_school" ON "public"."email_deliveries"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "faqs_select_own_school" ON "public"."faqs"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "funnel_events_select_own_school" ON "public"."funnel_events"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "landing_sessions_select_own_school" ON "public"."landing_sessions"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "leads_select_own_school" ON "public"."leads"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "participants_select_own_school" ON "public"."participants"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "trial_occurrences_select_own_school" ON "public"."trial_occurrences"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "trial_offerings_select_own_school" ON "public"."trial_offerings"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "trial_windows_select_own_school" ON "public"."trial_windows"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "whatsapp_booking_intents_select_own_school" ON "public"."whatsapp_booking_intents"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "whatsapp_deliveries_select_own_school" ON "public"."whatsapp_deliveries"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "whatsapp_jobs_select_own_school" ON "public"."whatsapp_jobs"
  USING (school_id = (SELECT s.school_id FROM public.school_settings s WHERE s.owner_user_id = (SELECT auth.uid())));

ALTER POLICY "messages_select_own_school" ON "public"."messages"
  USING (EXISTS (SELECT 1 FROM public.conversations c JOIN public.school_settings s ON s.school_id = c.school_id
                WHERE c.id = messages.conversation_id AND s.owner_user_id = (SELECT auth.uid())));

CREATE INDEX bookings_school_contact_idx ON public.bookings USING btree (school_id, contact_id);
CREATE INDEX bookings_school_conversation_idx ON public.bookings USING btree (school_id, conversation_id);
CREATE INDEX bookings_school_landing_session_idx ON public.bookings USING btree (school_id, landing_session_id);
CREATE INDEX bookings_school_occurrence_idx ON public.bookings USING btree (school_id, trial_occurrence_id);
CREATE INDEX bookings_school_offering_idx ON public.bookings USING btree (school_id, trial_offering_id);
CREATE INDEX bookings_school_participant_idx ON public.bookings USING btree (school_id, participant_id);
CREATE INDEX bookings_school_window_idx ON public.bookings USING btree (school_id, trial_window_id);
CREATE INDEX conversations_school_contact_idx ON public.conversations USING btree (school_id, contact_id);
CREATE INDEX conversations_school_landing_session_idx ON public.conversations USING btree (school_id, landing_session_id);
CREATE INDEX email_deliveries_school_booking_idx ON public.email_deliveries USING btree (school_id, booking_id);
CREATE INDEX email_deliveries_school_lead_idx ON public.email_deliveries USING btree (school_id, lead_id);
CREATE INDEX leads_school_contact_idx ON public.leads USING btree (school_id, contact_id);
CREATE INDEX leads_school_landing_session_idx ON public.leads USING btree (school_id, landing_session_id);
CREATE INDEX leads_school_offering_idx ON public.leads USING btree (school_id, trial_offering_id);
CREATE INDEX participants_school_contact_idx ON public.participants USING btree (school_id, contact_id);
CREATE INDEX trial_occurrences_school_offering_idx ON public.trial_occurrences USING btree (school_id, trial_offering_id);
CREATE INDEX trial_occurrences_school_window_idx ON public.trial_occurrences USING btree (school_id, trial_window_id);
CREATE INDEX trial_windows_school_offering_idx ON public.trial_windows USING btree (school_id, trial_offering_id);
CREATE INDEX wa_booking_intents_school_conversation_idx ON public.whatsapp_booking_intents USING btree (school_id, conversation_id);
CREATE INDEX wa_booking_intents_school_offering_idx ON public.whatsapp_booking_intents USING btree (school_id, offering_id);
CREATE INDEX whatsapp_deliveries_school_booking_idx ON public.whatsapp_deliveries USING btree (school_id, booking_id);
CREATE INDEX whatsapp_deliveries_school_lead_idx ON public.whatsapp_deliveries USING btree (school_id, lead_id);
CREATE INDEX whatsapp_jobs_school_idx ON public.whatsapp_jobs USING btree (school_id);
