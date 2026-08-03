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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      companies: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          slug: string
          stage: string
          updated_at: string
          website: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          slug: string
          stage: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          slug?: string
          stage?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          role: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enrichment_feedback: {
        Row: {
          comment: string | null
          company_id: string
          created_at: string
          id: string
          inbound_id: string
          rating: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          company_id: string
          created_at?: string
          id?: string
          inbound_id: string
          rating: string
          user_id: string
        }
        Update: {
          comment?: string | null
          company_id?: string
          created_at?: string
          id?: string
          inbound_id?: string
          rating?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrichment_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrichment_feedback_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: false
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      enrichment_jobs: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          error_code: string | null
          id: string
          inbound_id: string
          next_attempt_at: string
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          error_code?: string | null
          id?: string
          inbound_id: string
          next_attempt_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          error_code?: string | null
          id?: string
          inbound_id?: string
          next_attempt_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrichment_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrichment_jobs_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: true
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound: {
        Row: {
          category: string
          company: string
          company_id: string
          created_at: string
          id: string
          linkedin: string
          name: string
          read_at: string | null
          relevant: string
          status: string
          updated_at: string
          website: string
          why: string
        }
        Insert: {
          category: string
          company: string
          company_id: string
          created_at?: string
          id?: string
          linkedin?: string
          name: string
          read_at?: string | null
          relevant: string
          status?: string
          updated_at?: string
          website?: string
          why: string
        }
        Update: {
          category?: string
          company?: string
          company_id?: string
          created_at?: string
          id?: string
          linkedin?: string
          name?: string
          read_at?: string | null
          relevant?: string
          status?: string
          updated_at?: string
          website?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbound_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      priorities: {
        Row: {
          company_id: string
          created_at: string
          details: string
          id: string
          type: string
        }
        Insert: {
          company_id: string
          created_at?: string
          details?: string
          id?: string
          type: string
        }
        Update: {
          company_id?: string
          created_at?: string
          details?: string
          id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "priorities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_versions: {
        Row: {
          company_id: string
          created_at: string
          id: string
          snapshot: Json
          snapshot_hash: string
          version: number
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          snapshot: Json
          snapshot_hash: string
          version: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          snapshot?: Json
          snapshot_hash?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "priority_versions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      reply_drafts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          body: string
          company_id: string
          created_at: string
          created_by: string
          id: string
          inbound_id: string
          source: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          body: string
          company_id: string
          created_at?: string
          created_by: string
          id?: string
          inbound_id: string
          source?: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string
          company_id?: string
          created_at?: string
          created_by?: string
          id?: string
          inbound_id?: string
          source?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reply_drafts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reply_drafts_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: true
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_enrichments: {
        Row: {
          company_id: string
          confidence: number
          created_at: string
          estimated_cost_usd: number | null
          id: string
          inbound_id: string
          input_hash: string
          input_tokens: number | null
          job_id: string
          model: string
          output_tokens: number | null
          prompt_version: string
          provider: string
          relevance_reasons: string[]
          risk_flags: string[]
          suggested_action: string
          summary: string
        }
        Insert: {
          company_id: string
          confidence: number
          created_at?: string
          estimated_cost_usd?: number | null
          id?: string
          inbound_id: string
          input_hash: string
          input_tokens?: number | null
          job_id: string
          model: string
          output_tokens?: number | null
          prompt_version: string
          provider: string
          relevance_reasons?: string[]
          risk_flags?: string[]
          suggested_action: string
          summary: string
        }
        Update: {
          company_id?: string
          confidence?: number
          created_at?: string
          estimated_cost_usd?: number | null
          id?: string
          inbound_id?: string
          input_hash?: string
          input_tokens?: number | null
          job_id?: string
          model?: string
          output_tokens?: number | null
          prompt_version?: string
          provider?: string
          relevance_reasons?: string[]
          risk_flags?: string[]
          suggested_action?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_enrichments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_enrichments_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: true
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_enrichments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "enrichment_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_events: {
        Row: {
          actor_id: string | null
          company_id: string
          created_at: string
          event_type: string
          id: string
          inbound_id: string
          metadata: Json
        }
        Insert: {
          actor_id?: string | null
          company_id: string
          created_at?: string
          event_type: string
          id?: string
          inbound_id: string
          metadata?: Json
        }
        Update: {
          actor_id?: string | null
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          inbound_id?: string
          metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "submission_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_events_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: false
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_notes: {
        Row: {
          author_id: string
          body: string
          company_id: string
          created_at: string
          id: string
          inbound_id: string
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          company_id: string
          created_at?: string
          id?: string
          inbound_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          company_id?: string
          created_at?: string
          id?: string
          inbound_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_notes_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: false
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_rate_limits: {
        Row: {
          company_id: string
          fingerprint: string
          request_count: number
          window_start: string
        }
        Insert: {
          company_id: string
          fingerprint: string
          request_count?: number
          window_start: string
        }
        Update: {
          company_id?: string
          fingerprint?: string
          request_count?: number
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_rate_limits_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_scores: {
        Row: {
          band: string
          company_id: string
          components: Json
          id: string
          inbound_id: string
          overridden_at: string | null
          overridden_by: string | null
          overridden_total: number | null
          override_reason: string | null
          priority_version_id: string
          reasons: string[]
          rubric_version: string
          scored_at: string
          total: number
        }
        Insert: {
          band: string
          company_id: string
          components: Json
          id?: string
          inbound_id: string
          overridden_at?: string | null
          overridden_by?: string | null
          overridden_total?: number | null
          override_reason?: string | null
          priority_version_id: string
          reasons?: string[]
          rubric_version: string
          scored_at?: string
          total: number
        }
        Update: {
          band?: string
          company_id?: string
          components?: Json
          id?: string
          inbound_id?: string
          overridden_at?: string | null
          overridden_by?: string | null
          overridden_total?: number | null
          override_reason?: string | null
          priority_version_id?: string
          reasons?: string[]
          rubric_version?: string
          scored_at?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "submission_scores_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_scores_inbound_id_fkey"
            columns: ["inbound_id"]
            isOneToOne: true
            referencedRelation: "inbound"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_scores_priority_version_id_fkey"
            columns: ["priority_version_id"]
            isOneToOne: false
            referencedRelation: "priority_versions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_company_with_priorities: {
        Args: {
          company_name: string
          company_stage: string
          company_website: string
          priority_details?: Json
          priority_types: string[]
        }
        Returns: {
          created_at: string
          id: string
          name: string
          owner_id: string
          slug: string
          stage: string
          updated_at: string
          website: string | null
        }
        SetofOptions: {
          from: "*"
          to: "companies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_or_create_priority_version: {
        Args: {
          priority_snapshot: Json
          priority_snapshot_hash: string
          target_company_id: string
        }
        Returns: {
          company_id: string
          created_at: string
          id: string
          snapshot: Json
          snapshot_hash: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "priority_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      inbox_unread_count: { Args: never; Returns: number }
      is_company_member: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      list_inbound: {
        Args: {
          cursor_created_at?: string
          cursor_id?: string
          cursor_score?: number
          filter_category?: string
          filter_status?: string
          page_size?: number
          search_text?: string
        }
        Returns: {
          category: string
          company: string
          company_id: string
          created_at: string
          id: string
          linkedin: string
          name: string
          note_count: number
          overridden_total: number
          read_at: string
          relevant: string
          score_band: string
          score_components: Json
          score_reasons: string[]
          score_total: number
          status: string
          website: string
          why: string
        }[]
      }
      override_submission_score: {
        Args: { new_total: number; reason: string; submission_id: string }
        Returns: {
          band: string
          company_id: string
          components: Json
          id: string
          inbound_id: string
          overridden_at: string | null
          overridden_by: string | null
          overridden_total: number | null
          override_reason: string | null
          priority_version_id: string
          reasons: string[]
          rubric_version: string
          scored_at: string
          total: number
        }
        SetofOptions: {
          from: "*"
          to: "submission_scores"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      replace_priorities: {
        Args: {
          priority_details?: Json
          priority_types: string[]
          target_company_id: string
        }
        Returns: {
          company_id: string
          created_at: string
          details: string
          id: string
          type: string
        }[]
        SetofOptions: {
          from: "*"
          to: "priorities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      submit_inbound: {
        Args: {
          company_slug: string
          request_fingerprint: string
          submission_category: string
          submission_relevant: string
          submission_why: string
          submitter_company: string
          submitter_linkedin: string
          submitter_name: string
          submitter_website: string
        }
        Returns: string
      }
      update_submission_status: {
        Args: { next_status: string; submission_id: string }
        Returns: {
          category: string
          company: string
          company_id: string
          created_at: string
          id: string
          linkedin: string
          name: string
          read_at: string | null
          relevant: string
          status: string
          updated_at: string
          website: string
          why: string
        }
        SetofOptions: {
          from: "*"
          to: "inbound"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
