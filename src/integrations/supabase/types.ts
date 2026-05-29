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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      admin_allowed_ips: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          ip: string
          label: string | null
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          ip: string
          label?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          ip?: string
          label?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      archived_orders: {
        Row: {
          archived_at: string
          created_at: string
          id: string
          original_order_id: string | null
          status: string
          valor: number
        }
        Insert: {
          archived_at?: string
          created_at: string
          id?: string
          original_order_id?: string | null
          status: string
          valor: number
        }
        Update: {
          archived_at?: string
          created_at?: string
          id?: string
          original_order_id?: string | null
          status?: string
          valor?: number
        }
        Relationships: []
      }
      doctors: {
        Row: {
          cidade: string | null
          created_at: string
          crm: string
          endereco: string
          estado: string
          id: string
          nome: string
        }
        Insert: {
          cidade?: string | null
          created_at?: string
          crm: string
          endereco: string
          estado: string
          id?: string
          nome: string
        }
        Update: {
          cidade?: string | null
          created_at?: string
          crm?: string
          endereco?: string
          estado?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      order_audit_logs: {
        Row: {
          action: string
          changed_by: string | null
          client_ip: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          order_id: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          changed_by?: string | null
          client_ip?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          order_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          changed_by?: string | null
          client_ip?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          order_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          bairro: string
          cep: string
          certificate_body: string | null
          cidade: string
          complemento: string | null
          cpf: string
          created_at: string
          custom_logo_url: string | null
          data_inicio: string
          data_nascimento: string
          dias_afastamento: number
          doctor_crm_override: string | null
          doctor_nome_override: string | null
          doenca: string
          email: string
          estado: string
          horario_chegada: string
          id: string
          nome_completo: string
          numero: string
          pdf_url: string | null
          pix_copy_paste: string | null
          pix_generated_at: string | null
          pix_qr_code_base64: string | null
          pix_transaction_id: string | null
          receipt_url: string | null
          rua: string
          source: string
          status: string
          telefone: string
          tipo_atestado: string
          unidade_endereco: string | null
          unidade_nome: string
          unidade_place_id: string
          updated_at: string
          valor: number
        }
        Insert: {
          bairro: string
          cep: string
          certificate_body?: string | null
          cidade: string
          complemento?: string | null
          cpf: string
          created_at?: string
          custom_logo_url?: string | null
          data_inicio: string
          data_nascimento: string
          dias_afastamento?: number
          doctor_crm_override?: string | null
          doctor_nome_override?: string | null
          doenca: string
          email: string
          estado: string
          horario_chegada: string
          id?: string
          nome_completo: string
          numero: string
          pdf_url?: string | null
          pix_copy_paste?: string | null
          pix_generated_at?: string | null
          pix_qr_code_base64?: string | null
          pix_transaction_id?: string | null
          receipt_url?: string | null
          rua: string
          source?: string
          status?: string
          telefone: string
          tipo_atestado: string
          unidade_endereco?: string | null
          unidade_nome: string
          unidade_place_id: string
          updated_at?: string
          valor: number
        }
        Update: {
          bairro?: string
          cep?: string
          certificate_body?: string | null
          cidade?: string
          complemento?: string | null
          cpf?: string
          created_at?: string
          custom_logo_url?: string | null
          data_inicio?: string
          data_nascimento?: string
          dias_afastamento?: number
          doctor_crm_override?: string | null
          doctor_nome_override?: string | null
          doenca?: string
          email?: string
          estado?: string
          horario_chegada?: string
          id?: string
          nome_completo?: string
          numero?: string
          pdf_url?: string | null
          pix_copy_paste?: string | null
          pix_generated_at?: string | null
          pix_qr_code_base64?: string | null
          pix_transaction_id?: string | null
          receipt_url?: string | null
          rua?: string
          source?: string
          status?: string
          telefone?: string
          tipo_atestado?: string
          unidade_endereco?: string | null
          unidade_nome?: string
          unidade_place_id?: string
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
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
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "vercel_admin"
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
  public: {
    Enums: {
      app_role: ["admin", "vercel_admin"],
    },
  },
} as const
