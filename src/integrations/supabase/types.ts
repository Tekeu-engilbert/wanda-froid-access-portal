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
      clients: {
        Row: { id: string; client_type: string; display_name: string; legal_name: string | null; contact_name: string | null; email: string | null; phone: string; billing_address: string | null; billing_postal_code: string | null; billing_city: string | null; notes: string | null; status: string; created_by: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; client_type: string; display_name: string; legal_name?: string | null; contact_name?: string | null; email?: string | null; phone: string; billing_address?: string | null; billing_postal_code?: string | null; billing_city?: string | null; notes?: string | null; status?: string; created_by?: string | null; created_at?: string; updated_at?: string }
        Update: { client_type?: string; display_name?: string; legal_name?: string | null; contact_name?: string | null; email?: string | null; phone?: string; billing_address?: string | null; billing_postal_code?: string | null; billing_city?: string | null; notes?: string | null; status?: string; updated_at?: string }
        Relationships: []
      }
      client_sites: {
        Row: { id: string; client_id: string; name: string; address: string; postal_code: string | null; city: string; contact_name: string | null; contact_phone: string | null; access_instructions: string | null; is_billing_site: boolean; status: string; created_at: string; updated_at: string }
        Insert: { id?: string; client_id: string; name: string; address: string; postal_code?: string | null; city: string; contact_name?: string | null; contact_phone?: string | null; access_instructions?: string | null; is_billing_site?: boolean; status?: string; created_at?: string; updated_at?: string }
        Update: { name?: string; address?: string; postal_code?: string | null; city?: string; contact_name?: string | null; contact_phone?: string | null; access_instructions?: string | null; is_billing_site?: boolean; status?: string; updated_at?: string }
        Relationships: []
      }
      equipments: {
        Row: { id: string; client_id: string; site_id: string | null; asset_code: string; category: string; designation: string; brand: string | null; model: string | null; serial_number: string | null; capacity_kw: number | null; installation_date: string | null; status: string; notes: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; client_id: string; site_id?: string | null; asset_code?: string; category: string; designation: string; brand?: string | null; model?: string | null; serial_number?: string | null; capacity_kw?: number | null; installation_date?: string | null; status?: string; notes?: string | null; created_at?: string; updated_at?: string }
        Update: { site_id?: string | null; category?: string; designation?: string; brand?: string | null; model?: string | null; serial_number?: string | null; capacity_kw?: number | null; installation_date?: string | null; status?: string; notes?: string | null; updated_at?: string }
        Relationships: []
      }
      equipment_fluids: {
        Row: { id: string; equipment_id: string; refrigerant_code: string; charge_kg: number; gwp: number; co2e_tonnes: number; installed_at: string | null; recovered_kg: number; notes: string | null; change_reason: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; equipment_id: string; refrigerant_code: string; charge_kg: number; gwp: number; installed_at?: string | null; recovered_kg?: number; notes?: string | null; change_reason?: string | null; created_at?: string; updated_at?: string }
        Update: { refrigerant_code?: string; charge_kg?: number; gwp?: number; installed_at?: string | null; recovered_kg?: number; notes?: string | null; change_reason?: string | null; updated_at?: string }
        Relationships: []
      }
      profiles: {
        Row: { id: string; prenom: string | null; nom: string | null; telephone: string | null; actif: boolean; client_id: string | null; created_at: string }
        Insert: { id: string; prenom?: string | null; nom?: string | null; telephone?: string | null; actif?: boolean; client_id?: string | null; created_at?: string }
        Update: { prenom?: string | null; nom?: string | null; telephone?: string | null; actif?: boolean; client_id?: string | null }
        Relationships: []
      }
      user_roles: {
        Row: { user_id: string; role: Database["public"]["Enums"]["app_role"]; created_at: string }
        Insert: { user_id: string; role: Database["public"]["Enums"]["app_role"]; created_at?: string }
        Update: { role?: Database["public"]["Enums"]["app_role"] }
        Relationships: []
      }
      audit_log: {
        Row: { id: number; actor_id: string | null; action: string; table_name: string; record_id: string | null; details: Json; created_at: string }
        Insert: { id?: never; actor_id?: string | null; action: string; table_name: string; record_id?: string | null; details?: Json; created_at?: string }
        Update: { actor_id?: string | null; action?: string; table_name?: string; record_id?: string | null; details?: Json; created_at?: string }
        Relationships: []
      }
      public_intake_requests: {
        Row: {
          id: string
          client_type: string
          contact_name: string
          email: string | null
          phone: string
          company: string | null
          city: string | null
          equipment: string | null
          request_type: string
          urgency: string
          message: string
          consent_at: string
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          client_type: string
          contact_name: string
          email?: string | null
          phone: string
          company?: string | null
          city?: string | null
          equipment?: string | null
          request_type: string
          urgency?: string
          message: string
          consent_at: string
          status?: string
          created_at?: string
        }
        Update: {
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: { Args: { _user_id: string; _role: Database["public"]["Enums"]["app_role"] }; Returns: boolean }
      is_profile_active: { Args: { _user_id?: string }; Returns: boolean }
      consume_public_intake_rate_limit: { Args: { _ip_hash: string }; Returns: boolean }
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
    Enums: {},
  },
} as const
