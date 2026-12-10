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
      client_service_requests: {
        Row: {
          assigned_to: string | null
          client_id: string
          created_at: string
          id: string
          internal_note: string | null
          message: string
          request_type: string
          requester_id: string
          status: string
          subject: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client_id: string
          created_at?: string
          id?: string
          internal_note?: string | null
          message: string
          request_type: string
          requester_id: string
          status?: string
          subject: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          assigned_to?: string | null
          client_id?: string
          created_at?: string
          id?: string
          internal_note?: string | null
          message?: string
          request_type?: string
          requester_id?: string
          status?: string
          subject?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_service_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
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
      commercial_document_versions: {
        Row: {
          created_at: string
          created_by: string | null
          document_id: string
          document_type: string
          id: string
          snapshot: NonNullable<Json>
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          document_id: string
          document_type: string
          id?: string
          snapshot: NonNullable<Json>
          version_number: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          document_id?: string
          document_type?: string
          id?: string
          snapshot?: NonNullable<Json>
          version_number?: number
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          activity_code: string
          bank_name: string | null
          bic: string | null
          brand_accent: string
          brand_background: string
          brand_primary: string
          city: string | null
          company_name: string
          contact_email: string | null
          contact_phone: string | null
          country: string
          country_code: string | null
          created_at: string
          currency: string
          fiscal_information_confirmed: boolean
          iban: string | null
          id: number
          legal_form: string | null
          legal_mentions: string | null
          payment_terms: string | null
          postal_code: string | null
          profile_completed: boolean
          public_description: string
          public_logo_url: string | null
          public_tagline: string
          registered_address: string | null
          registration_details: string | null
          registration_number: string
          registration_number_label: string
          share_capital: string | null
          siren: string
          siret: string
          tax_regime: string | null
          timezone: string
          updated_at: string
          updated_by: string | null
          vat_number: string
          vat_rate_default: number | null
          vat_status: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          activity_code?: string
          bank_name?: string | null
          bic?: string | null
          brand_accent?: string
          brand_background?: string
          brand_primary?: string
          city?: string | null
          company_name?: string
          contact_email?: string | null
          contact_phone?: string | null
          country?: string
          country_code?: string | null
          created_at?: string
          currency?: string
          fiscal_information_confirmed?: boolean
          iban?: string | null
          id?: number
          legal_form?: string | null
          legal_mentions?: string | null
          payment_terms?: string | null
          postal_code?: string | null
          profile_completed?: boolean
          public_description?: string
          public_logo_url?: string | null
          public_tagline?: string
          registered_address?: string | null
          registration_details?: string | null
          registration_number?: string
          registration_number_label?: string
          share_capital?: string | null
          siren?: string
          siret?: string
          tax_regime?: string | null
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          vat_number?: string
          vat_rate_default?: number | null
          vat_status?: string
          website?: string | null
        }
        Update: {
          activity_code?: string
          bank_name?: string | null
          bic?: string | null
          brand_accent?: string
          brand_background?: string
          brand_primary?: string
          city?: string | null
          company_name?: string
          contact_email?: string | null
          contact_phone?: string | null
          country?: string
          country_code?: string | null
          created_at?: string
          currency?: string
          fiscal_information_confirmed?: boolean
          iban?: string | null
          id?: number
          legal_form?: string | null
          legal_mentions?: string | null
          payment_terms?: string | null
          postal_code?: string | null
          profile_completed?: boolean
          public_description?: string
          public_logo_url?: string | null
          public_tagline?: string
          registered_address?: string | null
          registration_details?: string | null
          registration_number?: string
          registration_number_label?: string
          share_capital?: string | null
          siren?: string
          siret?: string
          tax_regime?: string | null
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          vat_number?: string
          vat_rate_default?: number | null
          vat_status?: string
          website?: string | null
        }
        Relationships: []
      }
      company_tax_rates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_default: boolean
          label: string
          rate: number
          tax_code: string | null
          tax_type: string
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          label: string
          rate: number
          tax_code?: string | null
          tax_type?: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string
          rate?: number
          tax_code?: string | null
          tax_type?: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      contract_equipment: {
        Row: {
          client_id: string
          contract_id: string
          created_at: string
          equipment_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          contract_id: string
          created_at?: string
          equipment_id: string
        }
        Update: {
          client_id?: string
          contract_id?: string
          created_at?: string
          equipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_equipment_contract_client_fk"
            columns: ["contract_id", "client_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "contract_equipment_equipment_client_fk"
            columns: ["equipment_id", "client_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id", "client_id"]
          },
        ]
      }
      contract_status_history: {
        Row: {
          changed_by: string
          contract_id: string
          created_at: string
          id: string
          new_status: string
          old_status: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          contract_id: string
          created_at?: string
          id?: string
          new_status: string
          old_status: string
          reason?: string | null
        }
        Update: {
          changed_by?: string
          contract_id?: string
          created_at?: string
          id?: string
          new_status?: string
          old_status?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_status_history_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_visit_interventions: {
        Row: {
          contract_visit_id: string
          created_at: string
          created_by: string
          equipment_id: string | null
          id: string
          intervention_id: string
          planned_end: string
          planned_start: string
          scheduled_date: string
          site_id: string | null
          technician_id: string | null
        }
        ComputedFields: never
        Insert: {
          contract_visit_id: string
          created_at?: string
          created_by?: string
          equipment_id?: string | null
          id?: string
          intervention_id: string
          planned_end: string
          planned_start: string
          scheduled_date: string
          site_id?: string | null
          technician_id?: string | null
        }
        Update: {
          contract_visit_id?: string
          created_at?: string
          created_by?: string
          equipment_id?: string | null
          id?: string
          intervention_id?: string
          planned_end?: string
          planned_start?: string
          scheduled_date?: string
          site_id?: string | null
          technician_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_visit_interventions_contract_visit_id_fkey"
            columns: ["contract_visit_id"]
            isOneToOne: false
            referencedRelation: "contract_visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_visit_interventions_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_visit_interventions_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: true
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_visit_interventions_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_visit_interventions_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_visits: {
        Row: {
          client_id: string
          completed_at: string | null
          contract_id: string
          created_at: string
          created_by: string
          id: string
          intervention_id: string | null
          report: string | null
          scheduled_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          completed_at?: string | null
          contract_id: string
          created_at?: string
          created_by?: string
          id?: string
          intervention_id?: string | null
          report?: string | null
          scheduled_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          completed_at?: string | null
          contract_id?: string
          created_at?: string
          created_by?: string
          id?: string
          intervention_id?: string | null
          report?: string | null
          scheduled_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_visits_contract_client_fk"
            columns: ["contract_id", "client_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "contract_visits_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          annual_amount: number
          client_id: string
          created_at: string
          created_by: string
          currency: string
          description: string | null
          end_date: string
          frequency: string
          id: string
          internal_notes: string | null
          reference: string
          renewed_from_contract_id: string | null
          service_scope: string | null
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_amount: number
          client_id: string
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          end_date: string
          frequency: string
          id?: string
          internal_notes?: string | null
          reference?: string
          renewed_from_contract_id?: string | null
          service_scope?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          annual_amount?: number
          client_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          end_date?: string
          frequency?: string
          id?: string
          internal_notes?: string | null
          reference?: string
          renewed_from_contract_id?: string | null
          service_scope?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_renewed_from_contract_id_fkey"
            columns: ["renewed_from_contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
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
      equipment_refrigerant_movements: {
        Row: {
          added_kg: number
          created_at: string
          equipment_id: string
          id: string
          intervention_id: string
          occurred_on: string
          recorded_by: string
          recovered_kg: number
          refrigerant_code: string
          report_id: string
        }
        ComputedFields: never
        Insert: {
          added_kg?: number
          created_at?: string
          equipment_id: string
          id?: string
          intervention_id: string
          occurred_on: string
          recorded_by: string
          recovered_kg?: number
          refrigerant_code: string
          report_id: string
        }
        Update: {
          added_kg?: number
          created_at?: string
          equipment_id?: string
          id?: string
          intervention_id?: string
          occurred_on?: string
          recorded_by?: string
          recovered_kg?: number
          refrigerant_code?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_refrigerant_movements_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_refrigerant_movements_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_refrigerant_movements_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "intervention_reports"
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
      intervention_checklist_templates: {
        Row: {
          active: boolean
          created_at: string
          equipment_category: string
          id: string
          items: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          equipment_category: string
          id?: string
          items: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          equipment_category?: string
          id?: string
          items?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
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
      intervention_operational_costs: {
        Row: {
          currency: string
          intervention_id: string
          note: string | null
          other_cost_ht: number
          travel_cost_ht: number
          travel_minutes: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          currency?: string
          intervention_id: string
          note?: string | null
          other_cost_ht?: number
          travel_cost_ht?: number
          travel_minutes?: number
          updated_at?: string
          updated_by?: string
        }
        Update: {
          currency?: string
          intervention_id?: string
          note?: string | null
          other_cost_ht?: number
          travel_cost_ht?: number
          travel_minutes?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "intervention_operational_costs_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: true
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      intervention_part_usages: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string
          currency: string
          equipment_id: string | null
          id: string
          intervention_id: string
          note: string | null
          quantity: number
          spare_part_id: string
          status: string
          total_cost_ht: number | null
          unit_cost_ht: number
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          equipment_id?: string | null
          id?: string
          intervention_id: string
          note?: string | null
          quantity: number
          spare_part_id: string
          status?: string
          total_cost_ht?: never
          unit_cost_ht: number
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          equipment_id?: string | null
          id?: string
          intervention_id?: string
          note?: string | null
          quantity?: number
          spare_part_id?: string
          status?: string
          total_cost_ht?: never
          unit_cost_ht?: number
        }
        Relationships: [
          {
            foreignKeyName: "intervention_part_usages_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_part_usages_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_part_usages_spare_part_id_fkey"
            columns: ["spare_part_id"]
            isOneToOne: false
            referencedRelation: "spare_parts"
            referencedColumns: ["id"]
          },
        ]
      }
      intervention_reports: {
        Row: {
          arrival_time: string | null
          billable_minutes: number | null
          break_minutes: number
          checklist: NonNullable<Json>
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
          overtime_minutes: number
          parts_used: string
          recommendations: string | null
          reference: string
          refrigerant_added_kg: number
          refrigerant_recovered_kg: number
          review_note: string | null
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
          billable_minutes?: number | null
          break_minutes?: number
          checklist?: NonNullable<Json>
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
          overtime_minutes?: number
          parts_used?: string
          recommendations?: string | null
          reference: string
          refrigerant_added_kg?: number
          refrigerant_recovered_kg?: number
          review_note?: string | null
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
          billable_minutes?: number | null
          break_minutes?: number
          checklist?: NonNullable<Json>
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
          overtime_minutes?: number
          parts_used?: string
          recommendations?: string | null
          reference?: string
          refrigerant_added_kg?: number
          refrigerant_recovered_kg?: number
          review_note?: string | null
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
      invoice_items: {
        Row: {
          created_at: string
          description: string
          discount_percent: number
          id: string
          invoice_id: string
          item_type: string
          line_tax_amount: number | null
          line_total_ht: number | null
          line_total_ttc: number | null
          position: number
          quantity: number
          source_usage_id: string | null
          spare_part_id: string | null
          tax_rate: number | null
          unit: string
          unit_cost_ht_snapshot: number | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          discount_percent?: number
          id?: string
          invoice_id: string
          item_type: string
          line_tax_amount?: never
          line_total_ht?: never
          line_total_ttc?: never
          position: number
          quantity: number
          source_usage_id?: string | null
          spare_part_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_cost_ht_snapshot?: number | null
          unit_price: number
        }
        Update: {
          created_at?: string
          description?: string
          discount_percent?: number
          id?: string
          invoice_id?: string
          item_type?: string
          line_tax_amount?: never
          line_total_ht?: never
          line_total_ttc?: never
          position?: number
          quantity?: number
          source_usage_id?: string | null
          spare_part_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_cost_ht_snapshot?: number | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_source_usage_id_fkey"
            columns: ["source_usage_id"]
            isOneToOne: false
            referencedRelation: "intervention_part_usages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_spare_part_id_fkey"
            columns: ["spare_part_id"]
            isOneToOne: false
            referencedRelation: "spare_parts"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          client_id: string
          created_at: string
          created_by: string
          currency: string
          description: string | null
          due_date: string | null
          id: string
          internal_reference: string
          issue_date: string
          source_quote_id: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          client_id: string
          created_at?: string
          created_by?: string
          currency: string
          description?: string | null
          due_date?: string | null
          id?: string
          internal_reference?: string
          issue_date?: string
          source_quote_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          client_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          due_date?: string | null
          id?: string
          internal_reference?: string
          issue_date?: string
          source_quote_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_source_quote_id_fkey"
            columns: ["source_quote_id"]
            isOneToOne: true
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_email_outbox: {
        Row: {
          attempt_count: number
          created_at: string
          id: string
          last_error: string | null
          notification_id: string
          provider_message_id: string | null
          recipient_id: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          created_at?: string
          id?: string
          last_error?: string | null
          notification_id: string
          provider_message_id?: string | null
          recipient_id: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          id?: string
          last_error?: string | null
          notification_id?: string
          provider_message_id?: string | null
          recipient_id?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_email_outbox_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: true
            referencedRelation: "user_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_email_outbox_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      public_intake_intervention_drafts: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          description: string | null
          equipment_id: string | null
          id: string
          intervention_id: string | null
          intervention_type: string
          preferred_timing: string | null
          request_id: string
          site_id: string
          status: string
          title: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          intervention_id?: string | null
          intervention_type: string
          preferred_timing?: string | null
          request_id: string
          site_id: string
          status?: string
          title: string
          updated_at?: string
          urgency: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          intervention_id?: string | null
          intervention_type?: string
          preferred_timing?: string | null
          request_id?: string
          site_id?: string
          status?: string
          title?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_intake_intervention_drafts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_intervention_drafts_equipment_client_fk"
            columns: ["equipment_id", "client_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "public_intake_intervention_drafts_intervention_id_fkey"
            columns: ["intervention_id"]
            isOneToOne: true
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_intervention_drafts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "public_intake_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_intervention_drafts_site_client_fk"
            columns: ["site_id", "client_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id", "client_id"]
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
          equipment_brand: string | null
          equipment_model: string | null
          id: string
          installation_address: string | null
          message: string
          phone: string
          preferred_timing: string | null
          request_type: string
          status: string
          symptoms: string | null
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
          equipment_brand?: string | null
          equipment_model?: string | null
          id?: string
          installation_address?: string | null
          message: string
          phone: string
          preferred_timing?: string | null
          request_type: string
          status?: string
          symptoms?: string | null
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
          equipment_brand?: string | null
          equipment_model?: string | null
          id?: string
          installation_address?: string | null
          message?: string
          phone?: string
          preferred_timing?: string | null
          request_type?: string
          status?: string
          symptoms?: string | null
          urgency?: string
        }
        Relationships: []
      }
      public_intake_workflow_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: never
          request_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: never
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_intake_workflow_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "public_intake_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      public_intake_workflows: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_intervention_id: string | null
          created_quote_id: string | null
          id: string
          internal_note: string | null
          matched_client_id: string | null
          matched_equipment_id: string | null
          matched_site_id: string | null
          qualification_status: string
          qualified_at: string | null
          qualified_by: string | null
          request_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_intervention_id?: string | null
          created_quote_id?: string | null
          id?: string
          internal_note?: string | null
          matched_client_id?: string | null
          matched_equipment_id?: string | null
          matched_site_id?: string | null
          qualification_status?: string
          qualified_at?: string | null
          qualified_by?: string | null
          request_id: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_intervention_id?: string | null
          created_quote_id?: string | null
          id?: string
          internal_note?: string | null
          matched_client_id?: string | null
          matched_equipment_id?: string | null
          matched_site_id?: string | null
          qualification_status?: string
          qualified_at?: string | null
          qualified_by?: string | null
          request_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_intake_workflow_site_client_fk"
            columns: ["matched_site_id", "matched_client_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id", "client_id"]
          },
          {
            foreignKeyName: "public_intake_workflows_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_created_intervention_id_fkey"
            columns: ["created_intervention_id"]
            isOneToOne: false
            referencedRelation: "interventions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_created_quote_id_fkey"
            columns: ["created_quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_matched_client_id_fkey"
            columns: ["matched_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_matched_equipment_fk"
            columns: ["matched_equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_matched_site_id_fkey"
            columns: ["matched_site_id"]
            isOneToOne: false
            referencedRelation: "client_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_intake_workflows_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "public_intake_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      public_site_pages: {
        Row: {
          content_blocks: NonNullable<Json>
          created_at: string
          display_order: number
          eyebrow: string
          hero_text: string
          hero_title: string
          id: string
          is_published: boolean
          meta_description: string
          meta_title: string
          navigation_label: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_blocks?: NonNullable<Json>
          created_at?: string
          display_order?: number
          eyebrow?: string
          hero_text?: string
          hero_title?: string
          id?: string
          is_published?: boolean
          meta_description?: string
          meta_title?: string
          navigation_label: string
          slug: string
          updated_at?: string
        }
        Update: {
          content_blocks?: NonNullable<Json>
          created_at?: string
          display_order?: number
          eyebrow?: string
          hero_text?: string
          hero_title?: string
          id?: string
          is_published?: boolean
          meta_description?: string
          meta_title?: string
          navigation_label?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_order_items: {
        Row: {
          created_at: string
          description: string
          id: string
          ordered_quantity: number
          purchase_order_id: string
          received_quantity: number
          spare_part_id: string
          unit_cost_ht_snapshot: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          ordered_quantity: number
          purchase_order_id: string
          received_quantity?: number
          spare_part_id: string
          unit_cost_ht_snapshot: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          ordered_quantity?: number
          purchase_order_id?: string
          received_quantity?: number
          spare_part_id?: string
          unit_cost_ht_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_spare_part_id_fkey"
            columns: ["spare_part_id"]
            isOneToOne: false
            referencedRelation: "spare_parts"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          expected_date: string | null
          id: string
          notes: string | null
          order_date: string
          reference: string
          status: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          reference: string
          status?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          reference?: string
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipt_items: {
        Row: {
          created_at: string
          id: string
          purchase_order_item_id: string
          quantity_received: number
          receipt_id: string
          returned_quantity: number
          unit_cost_ht_snapshot: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          purchase_order_item_id: string
          quantity_received: number
          receipt_id: string
          returned_quantity?: number
          unit_cost_ht_snapshot: number
        }
        Update: {
          created_at?: string
          id?: string
          purchase_order_item_id?: string
          quantity_received?: number
          receipt_id?: string
          returned_quantity?: number
          unit_cost_ht_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipt_items_purchase_order_item_id_fkey"
            columns: ["purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_items_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          purchase_order_id: string
          received_at: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_order_id: string
          received_at?: string
          reference: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_order_id?: string
          received_at?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipts_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_communications: {
        Row: {
          created_at: string
          created_by: string
          details: string
          direction: string
          event_type: string
          id: string
          occurred_at: string
          quote_id: string
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          details: string
          direction: string
          event_type: string
          id?: string
          occurred_at?: string
          quote_id: string
          status: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          details?: string
          direction?: string
          event_type?: string
          id?: string
          occurred_at?: string
          quote_id?: string
          status?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_communications_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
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
          source_usage_id: string | null
          spare_part_id: string | null
          tax_rate: number | null
          unit: string
          unit_cost_ht_snapshot: number | null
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
          source_usage_id?: string | null
          spare_part_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_cost_ht_snapshot?: number | null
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
          source_usage_id?: string | null
          spare_part_id?: string | null
          tax_rate?: number | null
          unit?: string
          unit_cost_ht_snapshot?: number | null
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
          {
            foreignKeyName: "quote_items_source_service_id_fkey"
            columns: ["source_service_id"]
            isOneToOne: false
            referencedRelation: "service_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_source_usage_id_fkey"
            columns: ["source_usage_id"]
            isOneToOne: false
            referencedRelation: "intervention_part_usages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_spare_part_id_fkey"
            columns: ["spare_part_id"]
            isOneToOne: false
            referencedRelation: "spare_parts"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          client_id: string
          created_at: string
          created_by: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          delivery_terms: string | null
          description: string | null
          follow_up_note: string | null
          id: string
          internal_notes: string | null
          intervention_id: string | null
          issue_date: string
          next_reminder_at: string | null
          payment_terms: string | null
          reference: string
          sent_at: string | null
          source_intervention_report_id: string | null
          status: string
          subject: string
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          client_id: string
          created_at?: string
          created_by?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          delivery_terms?: string | null
          description?: string | null
          follow_up_note?: string | null
          id?: string
          internal_notes?: string | null
          intervention_id?: string | null
          issue_date?: string
          next_reminder_at?: string | null
          payment_terms?: string | null
          reference?: string
          sent_at?: string | null
          source_intervention_report_id?: string | null
          status?: string
          subject: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          client_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          delivery_terms?: string | null
          description?: string | null
          follow_up_note?: string | null
          id?: string
          internal_notes?: string | null
          intervention_id?: string | null
          issue_date?: string
          next_reminder_at?: string | null
          payment_terms?: string | null
          reference?: string
          sent_at?: string | null
          source_intervention_report_id?: string | null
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
          {
            foreignKeyName: "quotes_source_intervention_report_id_fkey"
            columns: ["source_intervention_report_id"]
            isOneToOne: false
            referencedRelation: "intervention_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      service_catalog: {
        Row: {
          audience: string[]
          category: string
          created_at: string
          created_by: string | null
          currency: string
          description: string
          display_order: number
          duration_label: string | null
          id: string
          is_featured: boolean
          is_published: boolean
          name: string
          price_amount: number | null
          price_unit: string | null
          pricing_mode: string
          short_description: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string[]
          category: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          display_order?: number
          duration_label?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name: string
          price_amount?: number | null
          price_unit?: string | null
          pricing_mode?: string
          short_description: string
          slug: string
          updated_at?: string
        }
        Update: {
          audience?: string[]
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          display_order?: number
          duration_label?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name?: string
          price_amount?: number | null
          price_unit?: string | null
          pricing_mode?: string
          short_description?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      spare_part_stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          movement_type: string
          purchase_receipt_id: string | null
          quantity_delta: number
          reason: string | null
          spare_part_id: string
          supplier_return_id: string | null
          usage_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type: string
          purchase_receipt_id?: string | null
          quantity_delta: number
          reason?: string | null
          spare_part_id: string
          supplier_return_id?: string | null
          usage_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type?: string
          purchase_receipt_id?: string | null
          quantity_delta?: number
          reason?: string | null
          spare_part_id?: string
          supplier_return_id?: string | null
          usage_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spare_part_stock_movements_purchase_receipt_id_fkey"
            columns: ["purchase_receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spare_part_stock_movements_spare_part_id_fkey"
            columns: ["spare_part_id"]
            isOneToOne: false
            referencedRelation: "spare_parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spare_part_stock_movements_supplier_return_id_fkey"
            columns: ["supplier_return_id"]
            isOneToOne: false
            referencedRelation: "supplier_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      spare_parts: {
        Row: {
          active: boolean
          category: string
          created_at: string
          created_by: string | null
          currency: string
          current_stock: number
          designation: string
          id: string
          minimum_stock: number
          notes: string | null
          reference: string
          unit: string
          unit_cost_ht: number
          unit_sale_price_ht: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          current_stock?: number
          designation: string
          id?: string
          minimum_stock?: number
          notes?: string | null
          reference: string
          unit?: string
          unit_cost_ht?: number
          unit_sale_price_ht?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          current_stock?: number
          designation?: string
          id?: string
          minimum_stock?: number
          notes?: string | null
          reference?: string
          unit?: string
          unit_cost_ht?: number
          unit_sale_price_ht?: number
          updated_at?: string
        }
        Relationships: []
      }
      supplier_credit_note_refunds: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          refund_date: string
          refund_method: string
          refund_reference: string | null
          supplier_credit_note_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          refund_date: string
          refund_method: string
          refund_reference?: string | null
          supplier_credit_note_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          refund_date?: string
          refund_method?: string
          refund_reference?: string | null
          supplier_credit_note_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_credit_note_refunds_supplier_credit_note_id_fkey"
            columns: ["supplier_credit_note_id"]
            isOneToOne: false
            referencedRelation: "supplier_credit_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_credit_notes: {
        Row: {
          created_at: string
          created_by: string | null
          credit_note_date: string
          credit_note_number: string
          id: string
          reason: string
          supplier_invoice_id: string
          supplier_return_id: string | null
          total_ht: number
          total_ttc: number
          total_vat: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          credit_note_date: string
          credit_note_number: string
          id?: string
          reason: string
          supplier_invoice_id: string
          supplier_return_id?: string | null
          total_ht: number
          total_ttc: number
          total_vat: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credit_note_date?: string
          credit_note_number?: string
          id?: string
          reason?: string
          supplier_invoice_id?: string
          supplier_return_id?: string | null
          total_ht?: number
          total_ttc?: number
          total_vat?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_credit_notes_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_credit_notes_supplier_return_id_fkey"
            columns: ["supplier_return_id"]
            isOneToOne: false
            referencedRelation: "supplier_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_items: {
        Row: {
          billed_quantity: number
          created_at: string
          description: string
          id: string
          line_ht: number
          line_ttc: number
          line_vat: number
          purchase_order_item_id: string | null
          supplier_invoice_id: string
          unit_price_ht: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          billed_quantity: number
          created_at?: string
          description: string
          id?: string
          line_ht: number
          line_ttc: number
          line_vat: number
          purchase_order_item_id?: string | null
          supplier_invoice_id: string
          unit_price_ht: number
          vat_rate: number
        }
        Update: {
          billed_quantity?: number
          created_at?: string
          description?: string
          id?: string
          line_ht?: number
          line_ttc?: number
          line_vat?: number
          purchase_order_item_id?: string | null
          supplier_invoice_id?: string
          unit_price_ht?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_items_purchase_order_item_id_fkey"
            columns: ["purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_items_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_payment_reversals: {
        Row: {
          created_at: string
          id: string
          reason: string
          reversal_date: string
          reversed_by: string | null
          supplier_invoice_payment_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reversal_date: string
          reversed_by?: string | null
          supplier_invoice_payment_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reversal_date?: string
          reversed_by?: string | null
          supplier_invoice_payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_payment_rever_supplier_invoice_payment_id_fkey"
            columns: ["supplier_invoice_payment_id"]
            isOneToOne: true
            referencedRelation: "supplier_invoice_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_method: string
          payment_reference: string | null
          supplier_invoice_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date: string
          payment_method: string
          payment_reference?: string | null
          supplier_invoice_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          payment_reference?: string | null
          supplier_invoice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_payments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoices: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          due_date: string | null
          id: string
          invoice_date: string
          invoice_number: string
          notes: string | null
          purchase_order_id: string
          supplier_id: string
          total_ht: number
          total_ttc: number
          total_vat: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          due_date?: string | null
          id?: string
          invoice_date: string
          invoice_number: string
          notes?: string | null
          purchase_order_id: string
          supplier_id: string
          total_ht: number
          total_ttc: number
          total_vat: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          due_date?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          notes?: string | null
          purchase_order_id?: string
          supplier_id?: string
          total_ht?: number
          total_ttc?: number
          total_vat?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_return_items: {
        Row: {
          created_at: string
          id: string
          purchase_receipt_item_id: string
          quantity_returned: number
          supplier_return_id: string
          unit_cost_ht_snapshot: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          purchase_receipt_item_id: string
          quantity_returned: number
          supplier_return_id: string
          unit_cost_ht_snapshot: number
        }
        Update: {
          created_at?: string
          id?: string
          purchase_receipt_item_id?: string
          quantity_returned?: number
          supplier_return_id?: string
          unit_cost_ht_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_return_items_purchase_receipt_item_id_fkey"
            columns: ["purchase_receipt_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipt_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_return_items_supplier_return_id_fkey"
            columns: ["supplier_return_id"]
            isOneToOne: false
            referencedRelation: "supplier_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_returns: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          purchase_order_id: string
          reference: string
          returned_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_order_id: string
          reference: string
          returned_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_order_id?: string
          reference?: string
          returned_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_returns_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          contact_name: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      technician_absences: {
        Row: {
          absence_type: string
          created_at: string
          created_by: string
          ends_at: string
          id: string
          note: string | null
          starts_at: string
          technician_id: string
        }
        ComputedFields: never
        Insert: {
          absence_type: string
          created_at?: string
          created_by?: string
          ends_at: string
          id?: string
          note?: string | null
          starts_at: string
          technician_id: string
        }
        Update: {
          absence_type?: string
          created_at?: string
          created_by?: string
          ends_at?: string
          id?: string
          note?: string | null
          starts_at?: string
          technician_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "technician_absences_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technician_absences_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_cost_rate_history: {
        Row: {
          currency: string
          effective_from: string
          effective_to: string | null
          hourly_cost_ht: number
          id: string
          recorded_at: string
          recorded_by: string | null
          technician_id: string
        }
        ComputedFields: never
        Insert: {
          currency?: string
          effective_from: string
          effective_to?: string | null
          hourly_cost_ht: number
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          technician_id: string
        }
        Update: {
          currency?: string
          effective_from?: string
          effective_to?: string | null
          hourly_cost_ht?: number
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          technician_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "technician_cost_rate_history_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_cost_rates: {
        Row: {
          currency: string
          effective_from: string
          hourly_cost_ht: number
          technician_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          currency?: string
          effective_from?: string
          hourly_cost_ht: number
          technician_id: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          currency?: string
          effective_from?: string
          hourly_cost_ht?: number
          technician_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "technician_cost_rates_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_overtime_premium_history: {
        Row: {
          created_at: string
          created_by: string
          effective_from: string
          effective_to: string | null
          id: string
          premium_percent: number
          technician_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          effective_from: string
          effective_to?: string | null
          id?: string
          premium_percent: number
          technician_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          premium_percent?: number
          technician_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "technician_overtime_premium_history_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      technician_working_hours: {
        Row: {
          break_ends_at: string | null
          break_starts_at: string | null
          created_at: string
          ends_at: string | null
          id: string
          is_working_day: boolean
          starts_at: string | null
          technician_id: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          break_ends_at?: string | null
          break_starts_at?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_working_day?: boolean
          starts_at?: string | null
          technician_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          break_ends_at?: string | null
          break_starts_at?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_working_day?: boolean
          starts_at?: string | null
          technician_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "technician_working_hours_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: {
          created_at: string
          email_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          body: string
          created_at: string
          event_id: number
          id: string
          intervention_id: string
          notification_type: string
          read_at: string | null
          recipient_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          event_id: number
          id?: string
          intervention_id: string
          notification_type: string
          read_at?: string | null
          recipient_id: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          event_id?: number
          id?: string
          intervention_id?: string
          notification_type?: string
          read_at?: string | null
          recipient_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intervention_events"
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
            foreignKeyName: "user_notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      company_document_profile: {
        Row: {
          activity_code: string | null
          city: string | null
          company_name: string | null
          contact_email: string | null
          contact_phone: string | null
          country: string | null
          country_code: string | null
          currency: string | null
          fiscal_information_confirmed: boolean | null
          legal_form: string | null
          legal_mentions: string | null
          payment_terms: string | null
          postal_code: string | null
          registered_address: string | null
          registration_details: string | null
          registration_number: string | null
          registration_number_label: string | null
          share_capital: string | null
          siren: string | null
          siret: string | null
          tax_regime: string | null
          timezone: string | null
          vat_number: string | null
          vat_status: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          activity_code?: string | null
          city?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          country_code?: string | null
          currency?: string | null
          fiscal_information_confirmed?: boolean | null
          legal_form?: string | null
          legal_mentions?: string | null
          payment_terms?: string | null
          postal_code?: string | null
          registered_address?: string | null
          registration_details?: string | null
          registration_number?: string | null
          registration_number_label?: string | null
          share_capital?: string | null
          siren?: string | null
          siret?: string | null
          tax_regime?: string | null
          timezone?: string | null
          vat_number?: string | null
          vat_status?: string | null
          website?: string | null
        }
        Update: {
          activity_code?: string | null
          city?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          country_code?: string | null
          currency?: string | null
          fiscal_information_confirmed?: boolean | null
          legal_form?: string | null
          legal_mentions?: string | null
          payment_terms?: string | null
          postal_code?: string | null
          registered_address?: string | null
          registration_details?: string | null
          registration_number?: string | null
          registration_number_label?: string | null
          share_capital?: string | null
          siren?: string | null
          siret?: string | null
          tax_regime?: string | null
          timezone?: string | null
          vat_number?: string | null
          vat_status?: string | null
          website?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      cancel_intervention_part_usage: {
        Args: { p_reason: string; p_usage_id: string }
        Returns: undefined
      }
      check_technician_assignment_availability: {
        Args: {
          p_planned_end: string
          p_planned_start: string
          p_technician_id: string
        }
        Returns: Json
      }
      claim_notification_email_batch: {
        Args: { p_limit?: number }
        Returns: {
          body: string
          notification_id: string
          outbox_id: string
          recipient_email: string
          recipient_id: string
          title: string
        }[]
      }
      confirm_public_intake_intervention_draft: {
        Args: {
          p_draft_id: string
          p_end_time: string
          p_local_date: string
          p_start_time: string
          p_technician_id: string
        }
        Returns: Json
      }
      confirm_quote_email_sent: { Args: { p_quote_id: string }; Returns: Json }
      consume_public_intake_rate_limit: {
        Args: { _ip_hash: string }
        Returns: boolean
      }
      convert_public_intake_request: {
        Args: {
          p_create_client?: boolean
          p_existing_client_id?: string
          p_request_id: string
        }
        Returns: Json
      }
      create_contract: {
        Args: {
          _annual_amount: number
          _client_id: string
          _description?: string
          _end_date: string
          _equipment_ids?: string[]
          _frequency: string
          _service_scope?: string
          _start_date: string
        }
        Returns: string
      }
      create_equipment_from_public_intake_request: {
        Args: {
          p_category: string
          p_designation: string
          p_request_id: string
        }
        Returns: Json
      }
      create_intervention_from_contract_visit: {
        Args: {
          p_equipment_id: string
          p_planned_end: string
          p_planned_start: string
          p_site_id: string
          p_technician_id: string
          p_visit_id: string
        }
        Returns: string
      }
      create_invoice_draft_from_quote: {
        Args: { _due_date?: string; _quote_id: string }
        Returns: string
      }
      create_public_intake_intervention_draft: {
        Args: { p_request_id: string }
        Returns: Json
      }
      create_purchase_order: {
        Args: {
          p_expected_date: string
          p_lines: Json
          p_notes: string
          p_order_date: string
          p_reference: string
          p_supplier_id: string
        }
        Returns: string
      }
      create_quote_draft_from_validated_intervention_report: {
        Args: { p_report_id: string }
        Returns: string
      }
      create_site_from_public_intake_request: {
        Args: {
          p_address: string
          p_city: string
          p_request_id: string
          p_site_name: string
        }
        Returns: Json
      }
      generate_contract_visits: {
        Args: { p_contract_id: string }
        Returns: number
      }
      get_client_contract_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_client_intervention_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_client_quote_tracking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_company_bank_details: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_company_timezone: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_equipment_internal_notes: {
        Args: { p_equipment_id: string }
        Returns: string
      }
      get_notification_email_queue_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_company_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          activity_code: string
          brand_accent: string
          brand_background: string
          brand_primary: string
          city: string
          company_name: string
          contact_email: string
          contact_phone: string
          country: string
          country_code: string
          legal_form: string
          legal_mentions: string
          postal_code: string
          public_description: string
          public_logo_url: string
          public_tagline: string
          registered_address: string
          registration_details: string
          registration_number: string
          registration_number_label: string
          siren: string
          siret: string
          vat_number: string
          website: string
        }[]
      }
      get_public_site_content: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_profile_active: { Args: { _user_id?: string }; Returns: boolean }
      link_equipment_to_public_intake_request: {
        Args: { p_equipment_id: string; p_request_id: string }
        Returns: Json
      }
      list_active_technicians: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nom: string
          prenom: string
        }[]
      }
      list_employee_planning_interventions: {
        Args: { p_ends_at: string; p_starts_at: string }
        Returns: {
          assigned_technician_id: string
          client_id: string
          id: string
          planned_end: string
          planned_start: string
          site_id: string
          status: string
          title: string
        }[]
      }
      list_equipment_status_history: {
        Args: { p_equipment_id: string }
        Returns: {
          actor_id: string
          changed_at: string
          id: number
          new_status: string
          old_status: string
        }[]
      }
      list_technician_absence_availability: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          id: string
          starts_at: string
          technician_id: string
        }[]
      }
      preview_customer_invoice_issue: {
        Args: { p_invoice_id: string }
        Returns: Json
      }
      preview_public_intake_draft_assignment: {
        Args: {
          p_draft_id: string
          p_end_time: string
          p_local_date: string
          p_start_time: string
          p_technician_id: string
        }
        Returns: Json
      }
      receive_purchase_order: {
        Args: {
          p_lines: Json
          p_notes?: string
          p_order_id: string
          p_received_at?: string
        }
        Returns: string
      }
      register_supplier_credit_note: {
        Args: {
          p_credit_note_date: string
          p_credit_note_number: string
          p_invoice_id: string
          p_reason: string
          p_supplier_return_id?: string
          p_total_ht: number
          p_total_ttc: number
          p_total_vat: number
        }
        Returns: string
      }
      register_supplier_credit_note_refund: {
        Args: {
          p_amount: number
          p_credit_note_id: string
          p_notes?: string
          p_refund_date: string
          p_refund_method: string
          p_refund_reference?: string
        }
        Returns: string
      }
      register_supplier_invoice: {
        Args: {
          p_due_date: string
          p_invoice_date: string
          p_invoice_number: string
          p_lines: Json
          p_notes?: string
          p_purchase_order_id: string
          p_supplier_id: string
        }
        Returns: string
      }
      register_supplier_invoice_payment: {
        Args: {
          p_amount: number
          p_invoice_id: string
          p_notes?: string
          p_payment_date: string
          p_payment_method: string
          p_payment_reference?: string
        }
        Returns: string
      }
      renew_contract: {
        Args: {
          p_new_end_date: string
          p_new_start_date: string
          p_source_contract_id: string
        }
        Returns: string
      }
      respond_to_client_quote: {
        Args: { p_decision: string; p_quote_id: string }
        Returns: Json
      }
      return_supplier_goods: {
        Args: {
          p_lines: Json
          p_notes?: string
          p_order_id: string
          p_returned_at?: string
        }
        Returns: string
      }
      reverse_supplier_invoice_payment: {
        Args: {
          p_payment_id: string
          p_reason: string
          p_reversal_date?: string
        }
        Returns: string
      }
      set_company_tax_rate_default: {
        Args: { p_tax_rate_id: string }
        Returns: undefined
      }
      submit_purchase_order: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      transition_contract_status: {
        Args: { p_contract_id: string; p_new_status: string; p_reason?: string }
        Returns: undefined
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
