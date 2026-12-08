export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      service_catalog: {
        Row: {
          id: string; slug: string; name: string; category: string; audience: string[];
          short_description: string; description: string; pricing_mode: string; price_amount: number | null;
          currency: string; price_unit: string | null; duration_label: string | null;
          is_featured: boolean; is_published: boolean; display_order: number; created_by: string | null;
          created_at: string; updated_at: string;
        }
        Insert: {
          id?: string; slug: string; name: string; category: string; audience?: string[];
          short_description: string; description: string; pricing_mode?: string; price_amount?: number | null;
          currency?: string; price_unit?: string | null; duration_label?: string | null;
          is_featured?: boolean; is_published?: boolean; display_order?: number; created_by?: string | null;
          created_at?: string; updated_at?: string;
        }
        Update: {
          id?: string; slug?: string; name?: string; category?: string; audience?: string[];
          short_description?: string; description?: string; pricing_mode?: string; price_amount?: number | null;
          currency?: string; price_unit?: string | null; duration_label?: string | null;
          is_featured?: boolean; is_published?: boolean; display_order?: number; created_by?: string | null;
          created_at?: string; updated_at?: string;
        }
        Relationships: []
      }
      client_service_requests: {
        Row: {
          id: string; requester_id: string; client_id: string; request_type: string;
          subject: string; message: string; urgency: string; status: string;
          assigned_to: string | null; internal_note: string | null; created_at: string; updated_at: string;
        }
        Insert: {
          id?: string; requester_id: string; client_id: string; request_type: string;
          subject: string; message: string; urgency?: string; status?: string;
          assigned_to?: string | null; internal_note?: string | null; created_at?: string; updated_at?: string;
        }
        Update: {
          id?: string; requester_id?: string; client_id?: string; request_type?: string;
          subject?: string; message?: string; urgency?: string; status?: string;
          assigned_to?: string | null; internal_note?: string | null; created_at?: string; updated_at?: string;
        }
        Relationships: [
          { foreignKeyName: "client_service_requests_client_id_fkey"; columns: ["client_id"]; isOneToOne: false; referencedRelation: "clients"; referencedColumns: ["id"] },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      client_sites: {
        Row: {
          access_instructions: string | null
          address: string
          city: string
          client_id: string
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          id: string
          is_billing_site: boolean
          name: string
          postal_code: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_instructions?: string | null
          address: string
          city: string
          client_id: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_billing_site?: boolean
          name: string
          postal_code?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          access_instructions?: string | null
          address?: string
          city?: string
          client_id?: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_billing_site?: boolean
          name?: string
          postal_code?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          billing_address: string | null
          billing_city: string | null
          billing_postal_code: string | null
          client_type: string
          contact_name: string | null
          created_at: string
          created_by: string | null
          display_name: string
          email: string | null
          id: string
          legal_name: string | null
          notes: string | null
          phone: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_address?: string | null
          billing_city?: string | null
          billing_postal_code?: string | null
          client_type: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          display_name: string
          email?: string | null
          id?: string
          legal_name?: string | null
          notes?: string | null
          phone: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_address?: string | null
          billing_city?: string | null
          billing_postal_code?: string | null
          client_type?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string
          email?: string | null
          id?: string
          legal_name?: string | null
          notes?: string | null
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      equipment_fluids: {
        Row: {
          change_reason: string | null
          charge_kg: number
          co2e_tonnes: number | null
          created_at: string
          equipment_id: string
          gwp: number
          id: string
          installed_at: string | null
          notes: string | null
          recovered_kg: number
          refrigerant_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          change_reason?: string | null
          charge_kg: number
          co2e_tonnes?: never
          created_at?: string
          equipment_id: string
          gwp: number
          id?: string
          installed_at?: string | null
          notes?: string | null
          recovered_kg?: number
          refrigerant_code: string
          updated_at?: string
        }
        Update: {
          change_reason?: string | null
          charge_kg?: number
          co2e_tonnes?: never
          created_at?: string
          equipment_id?: string
          gwp?: number
          id?: string
          installed_at?: string | null
          notes?: string | null
          recovered_kg?: number
          refrigerant_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_fluids_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
        ]
      }
      equipments: {
        Row: {
          asset_code: string
          brand: string | null
          capacity_kw: number | null
          category: string
          client_id: string
          created_at: string
          designation: string
          id: string
          installation_date: string | null
          model: string | null
          notes: string | null
          serial_number: string | null
          site_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_code?: string
          brand?: string | null
          capacity_kw?: number | null
          category: string
          client_id: string
          created_at?: string
          designation: string
          id?: string
          installation_date?: string | null
          model?: string | null
          notes?: string | null
          serial_number?: string | null
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          asset_code?: string
          brand?: string | null
          capacity_kw?: number | null
          category?: string
          client_id?: string
          created_at?: string
          designation?: string
          id?: string
          installation_date?: string | null
          model?: string | null
          notes?: string | null
          serial_number?: string | null
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipments_site_belongs_to_client"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id", "client_id"]
          },
        ]
      }
      intervention_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          intervention_id: string
          new_status: string | null
          old_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: never
          intervention_id: string
          new_status?: string | null
          old_status?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: never
          intervention_id?: string
          new_status?: string | null
          old_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intervention_events_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: { user_id: string; email_enabled: boolean; created_at: string; updated_at: string }
        Insert: { user_id: string; email_enabled?: boolean; created_at?: string; updated_at?: string }
        Update: { email_enabled?: boolean; updated_at?: string }
        Relationships: [{
          foreignKeyName: "user_notification_preferences_user_id_fkey"
          columns: ["user_id"]
          isOneToOne: true
          referencedRelation: "profiles"
          referencedColumns: ["id"]
        }]
      }
      notification_email_outbox: {
        Row: {
          id: string; notification_id: string; recipient_id: string; status: string;
          attempt_count: number; provider_message_id: string | null; last_error: string | null;
          created_at: string; updated_at: string; sent_at: string | null
        }
        Insert: {
          id?: string; notification_id: string; recipient_id: string; status?: string;
          attempt_count?: number; provider_message_id?: string | null; last_error?: string | null;
          created_at?: string; updated_at?: string; sent_at?: string | null
        }
        Update: {
          status?: string; attempt_count?: number; provider_message_id?: string | null;
          last_error?: string | null; updated_at?: string; sent_at?: string | null
        }
        Relationships: [
          { foreignKeyName: "notification_email_outbox_notification_id_fkey"; columns: ["notification_id"]; isOneToOne: true; referencedRelation: "user_notifications"; referencedColumns: ["id"] },
          { foreignKeyName: "notification_email_outbox_recipient_id_fkey"; columns: ["recipient_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ]
      }
      user_notifications: {
        Row: {
          id: string
          recipient_id: string
          intervention_id: string
          event_id: number
          notification_type: string
          title: string
          body: string
          created_at: string
          read_at: string | null
        }
        Insert: {
          id?: string
          recipient_id: string
          intervention_id: string
          event_id: number
          notification_type: string
          title: string
          body: string
          created_at?: string
          read_at?: string | null
        }
        Update: {
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intervention_events"
            referencedColumns: ["id"]
          },
        ]
      }
      intervention_reports: {
        Row: {
          arrival_time: string | null
          client_comment: string | null
          client_contact_name: string | null
          created_at: string
          created_by: string
          departure_time: string | null
          findings: string
          follow_up: string | null
          id: string
          intervention_id: string
          measurements: NonNullable<Json>
          parts_used: string
          recommendations: string | null
          reference: string
          refrigerant_added_kg: number
          refrigerant_recovered_kg: number
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          technician_name: string | null
          updated_at: string
          visit_date: string
          work_done: string
        }
        ComputedFields: never
        Insert: {
          arrival_time?: string | null
          client_comment?: string | null
          client_contact_name?: string | null
          created_at?: string
          created_by?: string
          departure_time?: string | null
          findings?: string
          follow_up?: string | null
          id?: string
          intervention_id: string
          measurements?: NonNullable<Json>
          parts_used?: string
          recommendations?: string | null
          reference: string
          refrigerant_added_kg?: number
          refrigerant_recovered_kg?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          technician_name?: string | null
          updated_at?: string
          visit_date?: string
          work_done?: string
        }
        Update: {
          arrival_time?: string | null
          client_comment?: string | null
          client_contact_name?: string | null
          created_at?: string
          created_by?: string
          departure_time?: string | null
          findings?: string
          follow_up?: string | null
          id?: string
          intervention_id?: string
          measurements?: NonNullable<Json>
          parts_used?: string
          recommendations?: string | null
          reference?: string
          refrigerant_added_kg?: number
          refrigerant_recovered_kg?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          technician_name?: string | null
          updated_at?: string
          visit_date?: string
          work_done?: string
        }
        Relationships: [
          {
            foreignKeyName: "intervention_reports_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: true
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_working_hours: {
        Row: { id: string; technician_id: string; weekday: number; is_working_day: boolean; starts_at: string | null; ends_at: string | null; break_starts_at: string | null; break_ends_at: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; technician_id: string; weekday: number; is_working_day?: boolean; starts_at?: string | null; ends_at?: string | null; break_starts_at?: string | null; break_ends_at?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; technician_id?: string; weekday?: number; is_working_day?: boolean; starts_at?: string | null; ends_at?: string | null; break_starts_at?: string | null; break_ends_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "technician_working_hours_technician_id_fkey"; columns: ["technician_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ]
      }
      technician_absences: {
        Row: { id: string; technician_id: string; absence_type: string; starts_at: string; ends_at: string; note: string | null; created_by: string; created_at: string }
        Insert: { id?: string; technician_id: string; absence_type: string; starts_at: string; ends_at: string; note?: string | null; created_by?: string; created_at?: string }
        Update: { id?: string; technician_id?: string; absence_type?: string; starts_at?: string; ends_at?: string; note?: string | null; created_by?: string; created_at?: string }
        Relationships: [
          { foreignKeyName: "technician_absences_technician_id_fkey"; columns: ["technician_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "technician_absences_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ]
      }
      interventions: {
        Row: {
          assigned_technician_id: string | null
          client_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          equipment_id: string | null
          id: string
          internal_notes: string | null
          intervention_type: string
          planned_end: string
          planned_start: string
          reference: string
          site_id: string
          started_at: string | null
          status: string
          title: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          assigned_technician_id?: string | null
          client_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          internal_notes?: string | null
          intervention_type: string
          planned_end: string
          planned_start: string
          reference?: string
          site_id: string
          started_at?: string | null
          status?: string
          title: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          assigned_technician_id?: string | null
          client_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          internal_notes?: string | null
          intervention_type?: string
          planned_end?: string
          planned_start?: string
          reference?: string
          site_id?: string
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "interventions_assigned_technician_id_fkey"
            columns: ["assigned_technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interventions_equipment_client_fk"
            columns: ["equipment_id", "client_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "interventions_site_client_fk"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id", "client_id"]
          },
        ]
      }
      profiles: {
        Row: {
          actif: boolean
          client_id: string | null
          created_at: string
          id: string
          nom: string | null
          prenom: string | null
          telephone: string | null
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          client_id?: string | null
          created_at?: string
          id: string
          nom?: string | null
          prenom?: string | null
          telephone?: string | null
        }
        Update: {
          actif?: boolean
          client_id?: string | null
          created_at?: string
          id?: string
          nom?: string | null
          prenom?: string | null
          telephone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      public_intake_requests: {
        Row: {
          city: string | null
          client_type: string
          company: string | null
          consent_at: string
          contact_name: string
          created_at: string
          email: string | null
          equipment: string | null
          id: string
          message: string
          phone: string
          request_type: string
          status: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          client_type: string
          company?: string | null
          consent_at: string
          contact_name: string
          created_at?: string
          email?: string | null
          equipment?: string | null
          id?: string
          message: string
          phone: string
          request_type: string
          status?: string
          urgency?: string
        }
        Update: {
          city?: string | null
          client_type?: string
          company?: string | null
          consent_at?: string
          contact_name?: string
          created_at?: string
          email?: string | null
          equipment?: string | null
          id?: string
          message?: string
          phone?: string
          request_type?: string
          status?: string
          urgency?: string
        }
        Relationships: []
      }
      quote_items: {
        Row: {
          created_at: string
          description: string
          discount_percent: number
          id: string
          item_type: string
          line_tax_amount: number | null
          line_total_ht: number | null
          line_total_ttc: number | null
          position: number
          quantity: number
          quote_id: string
          source_service_id: string | null
          tax_rate: number | null
          unit: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          discount_percent?: number
          id?: string
          item_type?: string
          line_tax_amount?: never
          line_total_ht?: never
          line_total_ttc?: never
          position?: number
          quantity?: number
          quote_id: string
          source_service_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          discount_percent?: number
          id?: string
          item_type?: string
          line_tax_amount?: never
          line_total_ht?: never
          line_total_ttc?: never
          position?: number
          quantity?: number
          quote_id?: string
          source_service_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          currency: string
          decided_at: string | null
          delivery_terms: string | null
          description: string | null
          id: string
          internal_notes: string | null
          intervention_id: string | null
          issue_date: string
          payment_terms: string | null
          reference: string
          sent_at: string | null
          status: string
          subject: string
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string
          currency?: string
          decided_at?: string | null
          delivery_terms?: string | null
          description?: string | null
          id?: string
          internal_notes?: string | null
          intervention_id?: string | null
          issue_date?: string
          payment_terms?: string | null
          reference?: string
          sent_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          decided_at?: string | null
          delivery_terms?: string | null
          description?: string | null
          id?: string
          internal_notes?: string | null
          intervention_id?: string | null
          issue_date?: string
          payment_terms?: string | null
          reference?: string
          sent_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      list_equipment_status_history: {
        Args: { p_equipment_id: string }
        Returns: { id: number; old_status: string; new_status: string; actor_id: string | null; changed_at: string }[]
      }
      get_client_contract_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_client_quote_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_notification_email_queue_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_notification_email_batch: {
        Args: { p_limit?: number }
        Returns: {
          outbox_id: string
          notification_id: string
          recipient_id: string
          recipient_email: string
          title: string
          body: string
        }[]
      }
      confirm_quote_email_sent: {
        Args: { p_quote_id: string }
        Returns: Json
      }
      respond_to_client_quote: {
        Args: { p_quote_id: string; p_decision: string }
        Returns: Json
      }
      get_client_intervention_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      consume_public_intake_rate_limit: {
        Args: { _ip_hash: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_profile_active: { Args: { _user_id?: string }; Returns: boolean }
      list_active_technicians: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nom: string
          prenom: string
        }[]
      }
      list_technician_absence_availability: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          technician_id: string
          starts_at: string
          ends_at: string
        }[]
      }
      list_employee_planning_interventions: {
        Args: { p_starts_at: string; p_ends_at: string }
        Returns: {
          id: string
          title: string
          status: string
          planned_start: string
          planned_end: string
          assigned_technician_id: string | null
          client_id: string
          site_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "technicien" | "secretaire" | "employe" | "client"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "technicien", "secretaire", "employe", "client"],
    },
  },
} as const
