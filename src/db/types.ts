export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      bookings: {
        Row: {
          cancelled_at: string | null;
          contact_email_snapshot: string | null;
          contact_id: string;
          contact_name_snapshot: string;
          contact_phone_snapshot: string;
          conversation_id: string | null;
          created_at: string;
          end_at: string;
          ics_sequence: number;
          ics_uid: string;
          id: string;
          idempotency_key: string;
          instructions_snapshot: string | null;
          is_preview: boolean;
          landing_session_id: string | null;
          location_snapshot: string | null;
          offering_name_snapshot: string;
          participant_age_snapshot: number;
          participant_id: string;
          participant_name_snapshot: string;
          school_id: string;
          start_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          timezone_snapshot: string;
          trial_occurrence_id: string;
          trial_offering_id: string;
          trial_window_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          contact_email_snapshot?: string | null;
          contact_id: string;
          contact_name_snapshot: string;
          contact_phone_snapshot: string;
          conversation_id?: string | null;
          created_at?: string;
          end_at: string;
          ics_sequence?: number;
          ics_uid: string;
          id?: string;
          idempotency_key: string;
          instructions_snapshot?: string | null;
          is_preview?: boolean;
          landing_session_id?: string | null;
          location_snapshot?: string | null;
          offering_name_snapshot: string;
          participant_age_snapshot: number;
          participant_id: string;
          participant_name_snapshot: string;
          school_id: string;
          start_at: string;
          status?: Database["public"]["Enums"]["booking_status"];
          timezone_snapshot: string;
          trial_occurrence_id: string;
          trial_offering_id: string;
          trial_window_id: string;
          updated_at?: string;
        };
        Update: {
          cancelled_at?: string | null;
          contact_email_snapshot?: string | null;
          contact_id?: string;
          contact_name_snapshot?: string;
          contact_phone_snapshot?: string;
          conversation_id?: string | null;
          created_at?: string;
          end_at?: string;
          ics_sequence?: number;
          ics_uid?: string;
          id?: string;
          idempotency_key?: string;
          instructions_snapshot?: string | null;
          is_preview?: boolean;
          landing_session_id?: string | null;
          location_snapshot?: string | null;
          offering_name_snapshot?: string;
          participant_age_snapshot?: number;
          participant_id?: string;
          participant_name_snapshot?: string;
          school_id?: string;
          start_at?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          timezone_snapshot?: string;
          trial_occurrence_id?: string;
          trial_offering_id?: string;
          trial_window_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_contact_fk";
            columns: ["school_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_conversation_fk";
            columns: ["school_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_landing_session_fk";
            columns: ["school_id", "landing_session_id"];
            isOneToOne: false;
            referencedRelation: "landing_sessions";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_occurrence_fk";
            columns: ["school_id", "trial_occurrence_id"];
            isOneToOne: false;
            referencedRelation: "trial_occurrences";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_offering_fk";
            columns: ["school_id", "trial_offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_participant_fk";
            columns: ["school_id", "participant_id"];
            isOneToOne: false;
            referencedRelation: "participants";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "bookings_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_window_fk";
            columns: ["school_id", "trial_window_id"];
            isOneToOne: false;
            referencedRelation: "trial_windows";
            referencedColumns: ["school_id", "id"];
          },
        ];
      };
      contacts: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          phone: string;
          school_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          phone: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          phone?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contacts_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          contact_id: string | null;
          created_at: string;
          end_reason: Database["public"]["Enums"]["conversation_end_reason"] | null;
          ended_at: string | null;
          expires_at: string;
          generating_at: string | null;
          id: string;
          landing_session_id: string | null;
          last_message_at: string | null;
          resume_token_hash: string;
          school_id: string;
          updated_at: string;
          wa_id_hash: string | null;
        };
        ComputedFields: never;
        Insert: {
          contact_id?: string | null;
          created_at?: string;
          end_reason?: Database["public"]["Enums"]["conversation_end_reason"] | null;
          ended_at?: string | null;
          expires_at: string;
          generating_at?: string | null;
          id?: string;
          landing_session_id?: string | null;
          last_message_at?: string | null;
          resume_token_hash: string;
          school_id: string;
          updated_at?: string;
          wa_id_hash?: string | null;
        };
        Update: {
          contact_id?: string | null;
          created_at?: string;
          end_reason?: Database["public"]["Enums"]["conversation_end_reason"] | null;
          ended_at?: string | null;
          expires_at?: string;
          generating_at?: string | null;
          id?: string;
          landing_session_id?: string | null;
          last_message_at?: string | null;
          resume_token_hash?: string;
          school_id?: string;
          updated_at?: string;
          wa_id_hash?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_contact_fk";
            columns: ["school_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "conversations_landing_session_fk";
            columns: ["school_id", "landing_session_id"];
            isOneToOne: false;
            referencedRelation: "landing_sessions";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "conversations_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      cron_runs: {
        Row: {
          ended_conversation_count: number;
          error_summary: string | null;
          failed_count: number;
          finished_at: string | null;
          id: string;
          reminder_count: number;
          result: Database["public"]["Enums"]["cron_result"] | null;
          sent_count: number;
          started_at: string;
          weekly_report_count: number;
        };
        ComputedFields: never;
        Insert: {
          ended_conversation_count?: number;
          error_summary?: string | null;
          failed_count?: number;
          finished_at?: string | null;
          id?: string;
          reminder_count?: number;
          result?: Database["public"]["Enums"]["cron_result"] | null;
          sent_count?: number;
          started_at?: string;
          weekly_report_count?: number;
        };
        Update: {
          ended_conversation_count?: number;
          error_summary?: string | null;
          failed_count?: number;
          finished_at?: string | null;
          id?: string;
          reminder_count?: number;
          result?: Database["public"]["Enums"]["cron_result"] | null;
          sent_count?: number;
          started_at?: string;
          weekly_report_count?: number;
        };
        Relationships: [];
      };
      email_deliveries: {
        Row: {
          attempts: number;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_reason: string | null;
          id: string;
          kind: Database["public"]["Enums"]["email_kind"];
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          payload: Json | null;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient: string;
          school_id: string;
          sent_at: string | null;
          state: Database["public"]["Enums"]["email_state"];
          terminal_cause: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          booking_id?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          failure_reason?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["email_kind"];
          last_error?: string | null;
          lead_id?: string | null;
          next_attempt_at?: string;
          payload?: Json | null;
          provider_id?: string | null;
          provider_idempotency_key: string;
          recipient: string;
          school_id: string;
          sent_at?: string | null;
          state?: Database["public"]["Enums"]["email_state"];
          terminal_cause?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          booking_id?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          failure_reason?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["email_kind"];
          last_error?: string | null;
          lead_id?: string | null;
          next_attempt_at?: string;
          payload?: Json | null;
          provider_id?: string | null;
          provider_idempotency_key?: string;
          recipient?: string;
          school_id?: string;
          sent_at?: string | null;
          state?: Database["public"]["Enums"]["email_state"];
          terminal_cause?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_deliveries_booking_fk";
            columns: ["school_id", "booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "email_deliveries_lead_fk";
            columns: ["school_id", "lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "email_deliveries_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      faqs: {
        Row: {
          answer: string;
          created_at: string;
          id: string;
          question: string;
          school_id: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          created_at?: string;
          id?: string;
          question: string;
          school_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          answer?: string;
          created_at?: string;
          id?: string;
          question?: string;
          school_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "faqs_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      funnel_events: {
        Row: {
          booking_id: string | null;
          conversation_id: string | null;
          created_at: string;
          event_type: string;
          id: string;
          landing_session_id: string | null;
          lead_id: string | null;
          metadata: Json | null;
          school_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          event_type: string;
          id?: string;
          landing_session_id?: string | null;
          lead_id?: string | null;
          metadata?: Json | null;
          school_id: string;
        };
        Update: {
          booking_id?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          event_type?: string;
          id?: string;
          landing_session_id?: string | null;
          lead_id?: string | null;
          metadata?: Json | null;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funnel_events_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      landing_sessions: {
        Row: {
          bot_exclusion_reason: string | null;
          created_at: string;
          first_seen_at: string;
          id: string;
          is_preview: boolean;
          last_seen_at: string;
          qualified_at: string | null;
          school_id: string;
          session_key_hash: string;
          updated_at: string;
          utm_campaign: string | null;
          utm_content: string | null;
          utm_medium: string | null;
          utm_source: string | null;
          utm_term: string | null;
        };
        ComputedFields: never;
        Insert: {
          bot_exclusion_reason?: string | null;
          created_at?: string;
          first_seen_at?: string;
          id?: string;
          is_preview?: boolean;
          last_seen_at?: string;
          qualified_at?: string | null;
          school_id: string;
          session_key_hash: string;
          updated_at?: string;
          utm_campaign?: string | null;
          utm_content?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          utm_term?: string | null;
        };
        Update: {
          bot_exclusion_reason?: string | null;
          created_at?: string;
          first_seen_at?: string;
          id?: string;
          is_preview?: boolean;
          last_seen_at?: string;
          qualified_at?: string | null;
          school_id?: string;
          session_key_hash?: string;
          updated_at?: string;
          utm_campaign?: string | null;
          utm_content?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          utm_term?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "landing_sessions_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          contact_id: string;
          created_at: string;
          id: string;
          landing_session_id: string;
          participant_age: number | null;
          participant_name: string | null;
          school_id: string;
          stated_need: string | null;
          status: string;
          trial_offering_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          contact_id: string;
          created_at?: string;
          id?: string;
          landing_session_id: string;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id: string;
          stated_need?: string | null;
          status?: string;
          trial_offering_id?: string | null;
          updated_at?: string;
        };
        Update: {
          contact_id?: string;
          created_at?: string;
          id?: string;
          landing_session_id?: string;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id?: string;
          stated_need?: string | null;
          status?: string;
          trial_offering_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_contact_fk";
            columns: ["school_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "leads_landing_session_fk";
            columns: ["school_id", "landing_session_id"];
            isOneToOne: false;
            referencedRelation: "landing_sessions";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "leads_offering_fk";
            columns: ["school_id", "trial_offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "leads_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          completion: Database["public"]["Enums"]["message_completion"];
          conversation_id: string;
          created_at: string;
          id: string;
          message_id: string;
          parts: NonNullable<Json>;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          completion?: Database["public"]["Enums"]["message_completion"];
          conversation_id: string;
          created_at?: string;
          id?: string;
          message_id: string;
          parts: NonNullable<Json>;
          role: string;
          updated_at?: string;
        };
        Update: {
          completion?: Database["public"]["Enums"]["message_completion"];
          conversation_id?: string;
          created_at?: string;
          id?: string;
          message_id?: string;
          parts?: NonNullable<Json>;
          role?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_conversations_id_fk";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      participants: {
        Row: {
          contact_id: string;
          created_at: string;
          id: string;
          name: string;
          normalized_name: string;
          school_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          contact_id: string;
          created_at?: string;
          id?: string;
          name: string;
          normalized_name: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          contact_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          normalized_name?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "participants_contact_fk";
            columns: ["school_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "participants_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      school_profiles: {
        Row: {
          access_notes: string | null;
          address: string | null;
          city: string | null;
          country: string;
          created_at: string;
          logo_url: string | null;
          name: string;
          parking_notes: string | null;
          phone: string | null;
          pricing: string | null;
          primary_color: string | null;
          school_id: string;
          trial_guidance: string | null;
          updated_at: string;
          website: string | null;
          welcome_message: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_notes?: string | null;
          address?: string | null;
          city?: string | null;
          country?: string;
          created_at?: string;
          logo_url?: string | null;
          name?: string;
          parking_notes?: string | null;
          phone?: string | null;
          pricing?: string | null;
          primary_color?: string | null;
          school_id: string;
          trial_guidance?: string | null;
          updated_at?: string;
          website?: string | null;
          welcome_message?: string | null;
        };
        Update: {
          access_notes?: string | null;
          address?: string | null;
          city?: string | null;
          country?: string;
          created_at?: string;
          logo_url?: string | null;
          name?: string;
          parking_notes?: string | null;
          phone?: string | null;
          pricing?: string | null;
          primary_color?: string | null;
          school_id?: string;
          trial_guidance?: string | null;
          updated_at?: string;
          website?: string | null;
          welcome_message?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "school_profiles_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: true;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      school_settings: {
        Row: {
          agent_instructions: string | null;
          created_at: string;
          notification_email: string;
          owner_user_id: string;
          previewed_at: string | null;
          school_id: string;
          updated_at: string;
          weekly_report_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          agent_instructions?: string | null;
          created_at?: string;
          notification_email?: string;
          owner_user_id: string;
          previewed_at?: string | null;
          school_id: string;
          updated_at?: string;
          weekly_report_enabled?: boolean;
        };
        Update: {
          agent_instructions?: string | null;
          created_at?: string;
          notification_email?: string;
          owner_user_id?: string;
          previewed_at?: string | null;
          school_id?: string;
          updated_at?: string;
          weekly_report_enabled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "school_settings_owner_user_id_fkey";
            columns: ["owner_user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_settings_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: true;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      schools: {
        Row: {
          approved_at: string | null;
          created_at: string;
          id: string;
          published_at: string | null;
          slug: string;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          slug: string;
          timezone: string;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          slug?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      trial_occurrences: {
        Row: {
          booked_count: number;
          capacity: number;
          created_at: string;
          end_at: string;
          id: string;
          school_id: string;
          start_at: string;
          trial_offering_id: string;
          trial_window_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booked_count?: number;
          capacity: number;
          created_at?: string;
          end_at: string;
          id?: string;
          school_id: string;
          start_at: string;
          trial_offering_id: string;
          trial_window_id: string;
          updated_at?: string;
        };
        Update: {
          booked_count?: number;
          capacity?: number;
          created_at?: string;
          end_at?: string;
          id?: string;
          school_id?: string;
          start_at?: string;
          trial_offering_id?: string;
          trial_window_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trial_occurrences_offering_fk";
            columns: ["school_id", "trial_offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "trial_occurrences_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trial_occurrences_window_fk";
            columns: ["school_id", "trial_window_id"];
            isOneToOne: false;
            referencedRelation: "trial_windows";
            referencedColumns: ["school_id", "id"];
          },
        ];
      };
      trial_offerings: {
        Row: {
          active: boolean;
          attire: string | null;
          created_at: string;
          description: string | null;
          expectations: string | null;
          id: string;
          maximum_age: number | null;
          minimum_age: number | null;
          name: string;
          school_id: string;
          updated_at: string;
          waiver_notes: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          attire?: string | null;
          created_at?: string;
          description?: string | null;
          expectations?: string | null;
          id?: string;
          maximum_age?: number | null;
          minimum_age?: number | null;
          name: string;
          school_id: string;
          updated_at?: string;
          waiver_notes?: string | null;
        };
        Update: {
          active?: boolean;
          attire?: string | null;
          created_at?: string;
          description?: string | null;
          expectations?: string | null;
          id?: string;
          maximum_age?: number | null;
          minimum_age?: number | null;
          name?: string;
          school_id?: string;
          updated_at?: string;
          waiver_notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "trial_offerings_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      trial_windows: {
        Row: {
          active: boolean;
          capacity: number;
          created_at: string;
          day_of_week: number;
          duration_minutes: number;
          id: string;
          label: string | null;
          school_id: string;
          start_minute: number;
          trial_offering_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          capacity: number;
          created_at?: string;
          day_of_week: number;
          duration_minutes: number;
          id?: string;
          label?: string | null;
          school_id: string;
          start_minute: number;
          trial_offering_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          capacity?: number;
          created_at?: string;
          day_of_week?: number;
          duration_minutes?: number;
          id?: string;
          label?: string | null;
          school_id?: string;
          start_minute?: number;
          trial_offering_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trial_windows_offering_fk";
            columns: ["school_id", "trial_offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "trial_windows_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          name: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id: string;
          name?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          name?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      web_turn_claims: {
        Row: {
          created_at: string;
          id: number;
          ip_hash: string;
          preview: boolean;
          school_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at: string;
          id?: never;
          ip_hash: string;
          preview: boolean;
          school_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          ip_hash?: string;
          preview?: boolean;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "web_turn_claims_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_booking_intents: {
        Row: {
          conversation_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          offering_id: string;
          participant_age: number | null;
          participant_name: string | null;
          school_id: string;
          slot_id: string;
          state: Database["public"]["Enums"]["whatsapp_booking_intent_state"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          expires_at: string;
          id?: string;
          offering_id: string;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id: string;
          slot_id: string;
          state?: Database["public"]["Enums"]["whatsapp_booking_intent_state"];
          updated_at?: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          offering_id?: string;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id?: string;
          slot_id?: string;
          state?: Database["public"]["Enums"]["whatsapp_booking_intent_state"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_booking_intents_conversation_fk";
            columns: ["school_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_booking_intents_offering_fk";
            columns: ["school_id", "offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_booking_intents_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_connection_secrets: {
        Row: {
          encrypted_pin: string;
          encrypted_token: string;
          school_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          encrypted_pin: string;
          encrypted_token: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          encrypted_pin?: string;
          encrypted_token?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_connection_secrets_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: true;
            referencedRelation: "whatsapp_connections";
            referencedColumns: ["school_id"];
          },
        ];
      };
      whatsapp_connections: {
        Row: {
          created_at: string;
          display_phone_number: string | null;
          failure_code: string | null;
          number_source: string;
          phone_number_id: string | null;
          school_id: string;
          state: string;
          updated_at: string;
          verified_name: string | null;
          waba_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_phone_number?: string | null;
          failure_code?: string | null;
          number_source?: string;
          phone_number_id?: string | null;
          school_id: string;
          state?: string;
          updated_at?: string;
          verified_name?: string | null;
          waba_id?: string | null;
        };
        Update: {
          created_at?: string;
          display_phone_number?: string | null;
          failure_code?: string | null;
          number_source?: string;
          phone_number_id?: string | null;
          school_id?: string;
          state?: string;
          updated_at?: string;
          verified_name?: string | null;
          waba_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: true;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_deliveries: {
        Row: {
          attempts: number;
          body: string | null;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_code: number | null;
          failure_reason: string | null;
          id: string;
          interactive_buttons: Json | null;
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          phone_number_id: string;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at: string | null;
          state: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at: string | null;
          template_name: string | null;
          template_params: Json | null;
          terminal_cause: string | null;
          updated_at: string;
          window_expires_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          body?: string | null;
          booking_id?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          failure_code?: number | null;
          failure_reason?: string | null;
          id?: string;
          interactive_buttons?: Json | null;
          last_error?: string | null;
          lead_id?: string | null;
          next_attempt_at?: string;
          phone_number_id: string;
          provider_id?: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome?: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at?: string | null;
          state?: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at?: string | null;
          template_name?: string | null;
          template_params?: Json | null;
          terminal_cause?: string | null;
          updated_at?: string;
          window_expires_at?: string | null;
        };
        Update: {
          attempts?: number;
          body?: string | null;
          booking_id?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          failure_code?: number | null;
          failure_reason?: string | null;
          id?: string;
          interactive_buttons?: Json | null;
          last_error?: string | null;
          lead_id?: string | null;
          next_attempt_at?: string;
          phone_number_id?: string;
          provider_id?: string | null;
          provider_idempotency_key?: string;
          recipient_wa_id?: string;
          school_id?: string;
          send_outcome?: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at?: string | null;
          state?: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at?: string | null;
          template_name?: string | null;
          template_params?: Json | null;
          terminal_cause?: string | null;
          updated_at?: string;
          window_expires_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_deliveries_booking_fk";
            columns: ["school_id", "booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_deliveries_lead_fk";
            columns: ["school_id", "lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_deliveries_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_jobs: {
        Row: {
          attempts: number;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          dedupe_key: string;
          failure_reason: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          phone_number_id: string;
          school_id: string | null;
          state: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          dedupe_key: string;
          failure_reason?: string | null;
          id?: string;
          kind?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload: NonNullable<Json>;
          phone_number_id: string;
          school_id?: string | null;
          state?: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          dedupe_key?: string;
          failure_reason?: string | null;
          id?: string;
          kind?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          phone_number_id?: string;
          school_id?: string | null;
          state?: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_jobs_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_lead_requests: {
        Row: {
          contact_name: string;
          conversation_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          lead_id: string | null;
          participant_age: number | null;
          participant_name: string | null;
          school_id: string;
          state: Database["public"]["Enums"]["whatsapp_lead_request_state"];
          stated_need: string | null;
          trial_offering_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          contact_name: string;
          conversation_id: string;
          created_at?: string;
          expires_at: string;
          id?: string;
          lead_id?: string | null;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id: string;
          state?: Database["public"]["Enums"]["whatsapp_lead_request_state"];
          stated_need?: string | null;
          trial_offering_id?: string | null;
          updated_at?: string;
        };
        Update: {
          contact_name?: string;
          conversation_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          lead_id?: string | null;
          participant_age?: number | null;
          participant_name?: string | null;
          school_id?: string;
          state?: Database["public"]["Enums"]["whatsapp_lead_request_state"];
          stated_need?: string | null;
          trial_offering_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_lead_requests_conversation_fk";
            columns: ["school_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_lead_requests_lead_fk";
            columns: ["school_id", "lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_lead_requests_offering_fk";
            columns: ["school_id", "trial_offering_id"];
            isOneToOne: false;
            referencedRelation: "trial_offerings";
            referencedColumns: ["school_id", "id"];
          },
          {
            foreignKeyName: "whatsapp_lead_requests_school_id_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      answer_whatsapp_lead_request: {
        Args: {
          p_consent: boolean;
          p_conversation_id: string;
          p_generation: string;
          p_inbound_id: string;
          p_inbound_text: string;
          p_now: string;
          p_owner_daily_limit: number;
          p_phone_number_id: string;
          p_reply_id: string;
          p_reply_message_id: string;
          p_request_id: string;
          p_school_id: string;
          p_wa_id: string;
          p_wamid: string;
        };
        Returns: {
          already_committed: boolean;
          delivery_ids: string[];
          lead_id: string;
          outcome: string;
          reply_message_id: string;
          reply_text: string;
        }[];
      };
      append_web_message: {
        Args: {
          p_completion: Database["public"]["Enums"]["message_completion"];
          p_conversation_id: string;
          p_generation: string;
          p_id: string;
          p_message_id: string;
          p_now: string;
          p_parts: Json;
          p_role: string;
          p_school_id: string;
        };
        Returns: string;
      };
      apply_whatsapp_status: {
        Args: {
          p_callback_attempt?: number;
          p_callback_id?: string;
          p_code?: number;
          p_error?: string;
          p_now?: string;
          p_permanent?: boolean;
          p_phone_number_id?: string;
          p_status: string;
          p_status_at?: string;
          p_wamid: string;
        };
        Returns: {
          attempts: number;
          body: string | null;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_code: number | null;
          failure_reason: string | null;
          id: string;
          interactive_buttons: Json | null;
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          phone_number_id: string;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at: string | null;
          state: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at: string | null;
          template_name: string | null;
          template_params: Json | null;
          terminal_cause: string | null;
          updated_at: string;
          window_expires_at: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      book_trial: {
        Args: {
          p_contact_name: string;
          p_conversation_id?: string;
          p_email?: string;
          p_idempotency_key: string;
          p_landing_token_hash?: string;
          p_now?: string;
          p_offering_id: string;
          p_participant_age: number;
          p_participant_name: string;
          p_phone: string;
          p_preview_owner_id?: string;
          p_resume_token_hash?: string;
          p_school_id: string;
          p_start_at: string;
          p_window_id: string;
        };
        Returns: {
          booking: Database["public"]["Tables"]["bookings"]["Row"];
          idempotent: boolean;
        }[];
      };
      cancel_dashboard_booking: { Args: { p_booking_id: string }; Returns: string };
      claim_email_deliveries: {
        Args: { p_ids?: string[]; p_limit?: number; p_now?: string; p_run_id: string };
        Returns: {
          attempts: number;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_reason: string | null;
          id: string;
          kind: Database["public"]["Enums"]["email_kind"];
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          payload: Json | null;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient: string;
          school_id: string;
          sent_at: string | null;
          state: Database["public"]["Enums"]["email_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "email_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_web_turn: {
        Args: {
          p_ip_daily: number;
          p_ip_hash: string;
          p_ip_hourly: number;
          p_now: string;
          p_preview: boolean;
          p_school_daily: number;
          p_school_id: string;
        };
        Returns: string;
      };
      claim_whatsapp_deliveries: {
        Args: {
          p_ids?: string[];
          p_limit?: number;
          p_now?: string;
          p_phone_number_ids?: string[];
          p_retry_only?: boolean;
          p_run_id: string;
        };
        Returns: {
          attempts: number;
          body: string | null;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_code: number | null;
          failure_reason: string | null;
          id: string;
          interactive_buttons: Json | null;
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          phone_number_id: string;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at: string | null;
          state: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at: string | null;
          template_name: string | null;
          template_params: Json | null;
          terminal_cause: string | null;
          updated_at: string;
          window_expires_at: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_whatsapp_jobs: {
        Args: {
          p_limit?: number;
          p_now?: string;
          p_phone_number_ids?: string[];
          p_retry_only?: boolean;
          p_run_id: string;
        };
        Returns: {
          attempts: number;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          dedupe_key: string;
          failure_reason: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          phone_number_id: string;
          school_id: string | null;
          state: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_whatsapp_signup: {
        Args: { p_phone_number_id: string; p_school_id: string };
        Returns: string;
      };
      commit_whatsapp_turn: {
        Args: {
          p_conversation_id: string;
          p_effect: Json;
          p_generation: string;
          p_inbound_id: string;
          p_inbound_text: string;
          p_now: string;
          p_phone_number_id: string;
          p_reply_chunks: Json;
          p_reply_id: string;
          p_reply_message_id: string;
          p_reply_text: string;
          p_school_id: string;
          p_wa_id: string;
          p_wamid: string;
        };
        Returns: {
          already_committed: boolean;
          delivery_ids: string[];
          lead_request_id: string;
          reply_message_id: string;
        }[];
      };
      confirm_whatsapp_booking: {
        Args: {
          p_conversation_id: string;
          p_generation: string;
          p_inbound_id: string;
          p_inbound_text: string;
          p_intent_id?: string;
          p_now?: string;
          p_phone_number_id: string;
          p_profile_name?: string;
          p_reply_id: string;
          p_reply_message_id: string;
          p_school_id: string;
          p_wa_id: string;
          p_wamid: string;
        };
        Returns: {
          already_committed: boolean;
          booking_id: string;
          delivery_ids: string[];
          outcome: string;
          reply_message_id: string;
          reply_text: string;
        }[];
      };
      create_lead: {
        Args: {
          p_channel: string;
          p_contact_name: string;
          p_email?: string;
          p_landing_token_hash: string;
          p_offering_id?: string;
          p_participant_age?: number;
          p_participant_name?: string;
          p_phone: string;
          p_school_id: string;
          p_stated_need?: string;
        };
        Returns: {
          contact_id: string;
          created_at: string;
          id: string;
          landing_session_id: string;
          participant_age: number | null;
          participant_name: string | null;
          school_id: string;
          stated_need: string | null;
          status: string;
          trial_offering_id: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "leads";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_onboarding_school: {
        Args: {
          p_city: string;
          p_name: string;
          p_notification_email: string;
          p_owner_email: string;
          p_owner_user_id: string;
          p_self_approve?: boolean;
          p_slug: string;
          p_timezone: string;
        };
        Returns: string;
      };
      create_settings_faq: {
        Args: { p_answer: string; p_question: string; p_school_id: string };
        Returns: {
          answer: string;
          created_at: string;
          id: string;
          question: string;
          school_id: string;
          sort_order: number;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "faqs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      delete_settings_window: { Args: { p_window_id: string }; Returns: string };
      end_inactive_conversations: { Args: { p_now: string }; Returns: number };
      end_web_conversation_at_limit: {
        Args: {
          p_conversation_id: string;
          p_generation: string;
          p_now: string;
          p_school_id: string;
        };
        Returns: boolean;
      };
      enqueue_email_delivery: {
        Args: {
          p_booking_id?: string;
          p_key: string;
          p_kind: Database["public"]["Enums"]["email_kind"];
          p_lead_id?: string;
          p_now?: string;
          p_recipient: string;
          p_school_id: string;
        };
        Returns: string;
      };
      enqueue_email_reminders: { Args: { p_now?: string }; Returns: number };
      enqueue_weekly_owner_reports: { Args: { p_now?: string }; Returns: number };
      enqueue_whatsapp_delivery: {
        Args: {
          p_body?: string;
          p_booking_id?: string;
          p_buttons?: Json;
          p_key: string;
          p_lead_id?: string;
          p_now?: string;
          p_phone_number_id: string;
          p_recipient: string;
          p_school_id: string;
          p_template_name?: string;
          p_template_params?: Json;
          p_window_expires_at?: string;
        };
        Returns: string;
      };
      finish_whatsapp_signup: {
        Args: {
          p_display_phone_number: string;
          p_encrypted_pin: string;
          p_encrypted_token: string;
          p_phone_number_id: string;
          p_school_id: string;
          p_verified_name: string;
          p_waba_id: string;
        };
        Returns: undefined;
      };
      get_overview_metrics: {
        Args: { p_now?: string; p_school_id: string };
        Returns: {
          active_class_times: number;
          active_trial_classes: number;
          chat_assisted_booking_events: number;
          converted_sessions: number;
          eligible_bookings: number;
          failed_emails: number;
          leads: number;
          upcoming_bookings: number;
        }[];
      };
      get_settings_windows: {
        Args: { p_school_id: string };
        Returns: {
          active: boolean;
          capacity: number;
          day_of_week: number;
          duration_minutes: number;
          has_upcoming_booking: boolean;
          id: string;
          label: string;
          max_upcoming_booked: number;
          offering_active: boolean;
          offering_name: string;
          on_calendar: boolean;
          start_minute: number;
          trial_offering_id: string;
        }[];
      };
      record_landing_session: {
        Args: {
          p_bot_exclusion_reason?: string;
          p_is_preview: boolean;
          p_school_id: string;
          p_session_key_hash: string;
          p_utm?: Json;
        };
        Returns: boolean;
      };
      recover_email_deliveries: {
        Args: { p_ids?: string[]; p_stale_before: string };
        Returns: {
          attempts: number;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_reason: string | null;
          id: string;
          kind: Database["public"]["Enums"]["email_kind"];
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          payload: Json | null;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient: string;
          school_id: string;
          sent_at: string | null;
          state: Database["public"]["Enums"]["email_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "email_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      recover_whatsapp_deliveries: {
        Args: { p_now?: string; p_phone_number_ids?: string[]; p_stale_before: string };
        Returns: {
          attempts: number;
          body: string | null;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_code: number | null;
          failure_reason: string | null;
          id: string;
          interactive_buttons: Json | null;
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          phone_number_id: string;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at: string | null;
          state: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at: string | null;
          template_name: string | null;
          template_params: Json | null;
          terminal_cause: string | null;
          updated_at: string;
          window_expires_at: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      recover_whatsapp_jobs: {
        Args: { p_phone_number_ids?: string[]; p_stale_before: string };
        Returns: {
          attempts: number;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          dedupe_key: string;
          failure_reason: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          phone_number_id: string;
          school_id: string | null;
          state: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      resolve_web_conversation: {
        Args: { p_now: string; p_school_id: string; p_token_hash: string };
        Returns: string;
      };
      resolve_whatsapp_conversation: {
        Args: { p_now: string; p_school_id: string; p_token_hash: string; p_wa_id_hash: string };
        Returns: string;
      };
      school_funnel_metrics: {
        Args: { p_from?: string; p_school_id: string; p_to?: string };
        Returns: {
          attended: number;
          bookings: number;
          cancelled: number;
          converted_visits: number;
          leads: number;
          no_shows: number;
          page_visits: number;
          trial_classes: number;
          unmarked: number;
          web_chats: number;
          whatsapp_chats: number;
        }[];
      };
      set_whatsapp_signup_state: {
        Args: { p_failure_code?: string; p_school_id: string; p_state: string };
        Returns: boolean;
      };
      start_email_delivery: {
        Args: { p_attempts: number; p_claimed_at: string; p_claimed_by: string; p_id: string };
        Returns: {
          attempts: number;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_reason: string | null;
          id: string;
          kind: Database["public"]["Enums"]["email_kind"];
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          payload: Json | null;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient: string;
          school_id: string;
          sent_at: string | null;
          state: Database["public"]["Enums"]["email_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "email_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      start_whatsapp_delivery: {
        Args: { p_attempts: number; p_claimed_at: string; p_claimed_by: string; p_id: string };
        Returns: {
          attempts: number;
          body: string | null;
          booking_id: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          failure_code: number | null;
          failure_reason: string | null;
          id: string;
          interactive_buttons: Json | null;
          last_error: string | null;
          lead_id: string | null;
          next_attempt_at: string;
          phone_number_id: string;
          provider_id: string | null;
          provider_idempotency_key: string;
          recipient_wa_id: string;
          school_id: string;
          send_outcome: Database["public"]["Enums"]["whatsapp_send_outcome"] | null;
          sent_at: string | null;
          state: Database["public"]["Enums"]["whatsapp_delivery_state"];
          status_at: string | null;
          template_name: string | null;
          template_params: Json | null;
          terminal_cause: string | null;
          updated_at: string;
          window_expires_at: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_deliveries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      start_whatsapp_job: {
        Args: {
          p_attempts: number;
          p_claimed_at: string;
          p_claimed_by: string;
          p_id: string;
          p_school_id?: string;
        };
        Returns: {
          attempts: number;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          dedupe_key: string;
          failure_reason: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          phone_number_id: string;
          school_id: string | null;
          state: Database["public"]["Enums"]["whatsapp_job_state"];
          terminal_cause: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "whatsapp_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      update_booking_attendance: {
        Args: { p_booking_id: string; p_status: string };
        Returns: boolean;
      };
      update_school_agent: {
        Args: { p_agent_instructions: string; p_school_id: string; p_welcome_message: string };
        Returns: undefined;
      };
      update_school_profile: {
        Args: { p_profile: Json; p_school_id: string; p_slug: string; p_timezone: string };
        Returns: undefined;
      };
      update_settings_window_capacity: {
        Args: { p_capacity: number; p_window_id: string };
        Returns: {
          max_booked: number;
          result: string;
        }[];
      };
    };
    Enums: {
      booking_status: "booked" | "showed" | "no_show" | "cancelled";
      conversation_end_reason: "inactivity" | "message_limit";
      cron_result: "success" | "error";
      email_kind:
        | "prospect_confirmation"
        | "booking_reminder"
        | "booking_cancellation"
        | "owner_booking"
        | "owner_cancellation"
        | "owner_lead"
        | "owner_whatsapp_confirmation_failed"
        | "owner_weekly_report";
      email_state:
        "pending" | "claimed" | "sent" | "failed" | "delivered" | "bounced" | "complained" | "dead";
      message_completion: "complete" | "streaming" | "aborted" | "error";
      whatsapp_booking_intent_state: "pending" | "confirmed" | "expired" | "superseded";
      whatsapp_delivery_state:
        "pending" | "claimed" | "sent" | "delivered" | "read" | "failed" | "dead";
      whatsapp_job_state: "pending" | "claimed" | "done" | "failed" | "dead";
      whatsapp_lead_request_state: "pending" | "shared" | "declined" | "expired" | "superseded";
      whatsapp_send_outcome: "accepted" | "unknown" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      booking_status: ["booked", "showed", "no_show", "cancelled"],
      conversation_end_reason: ["inactivity", "message_limit"],
      cron_result: ["success", "error"],
      email_kind: [
        "prospect_confirmation",
        "booking_reminder",
        "booking_cancellation",
        "owner_booking",
        "owner_cancellation",
        "owner_lead",
        "owner_whatsapp_confirmation_failed",
        "owner_weekly_report",
      ],
      email_state: [
        "pending",
        "claimed",
        "sent",
        "failed",
        "delivered",
        "bounced",
        "complained",
        "dead",
      ],
      message_completion: ["complete", "streaming", "aborted", "error"],
      whatsapp_booking_intent_state: ["pending", "confirmed", "expired", "superseded"],
      whatsapp_delivery_state: [
        "pending",
        "claimed",
        "sent",
        "delivered",
        "read",
        "failed",
        "dead",
      ],
      whatsapp_job_state: ["pending", "claimed", "done", "failed", "dead"],
      whatsapp_lead_request_state: ["pending", "shared", "declined", "expired", "superseded"],
      whatsapp_send_outcome: ["accepted", "unknown", "rejected"],
    },
  },
} as const;
