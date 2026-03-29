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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_alerts: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          message: string
          resolved: boolean | null
          type: string
        }
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          message: string
          resolved?: boolean | null
          type: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          message?: string
          resolved?: boolean | null
          type?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          auto_activate: boolean
          auto_approve: boolean
          auto_approve_methods: Json | null
          id: number
          updated_at: string
        }
        Insert: {
          auto_activate?: boolean
          auto_approve?: boolean
          auto_approve_methods?: Json | null
          id?: number
          updated_at?: string
        }
        Update: {
          auto_activate?: boolean
          auto_approve?: boolean
          auto_approve_methods?: Json | null
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      broadcasters: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
        }
        Relationships: []
      }
      chat_logs: {
        Row: {
          answer: string
          created_at: string
          id: number
          question: string
          rating: number | null
          response_time_ms: number | null
          session_id: string
          user_id: string | null
        }
        Insert: {
          answer: string
          created_at?: string
          id?: never
          question: string
          rating?: number | null
          response_time_ms?: number | null
          session_id: string
          user_id?: string | null
        }
        Update: {
          answer?: string
          created_at?: string
          id?: never
          question?: string
          rating?: number | null
          response_time_ms?: number | null
          session_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      chatbot_settings: {
        Row: {
          daily_token_limit: number
          error_message: string
          frequency_penalty: number
          id: number
          is_active: boolean
          max_history: number
          max_tokens: number
          model: string
          per_user_limit: number
          presence_penalty: number
          suggestions: Json
          system_prompt: string
          temperature: number
          top_p: number
          updated_at: string
          updated_by: string | null
          welcome_message: string
        }
        Insert: {
          daily_token_limit?: number
          error_message?: string
          frequency_penalty?: number
          id?: number
          is_active?: boolean
          max_history?: number
          max_tokens?: number
          model?: string
          per_user_limit?: number
          presence_penalty?: number
          suggestions?: Json
          system_prompt?: string
          temperature?: number
          top_p?: number
          updated_at?: string
          updated_by?: string | null
          welcome_message?: string
        }
        Update: {
          daily_token_limit?: number
          error_message?: string
          frequency_penalty?: number
          id?: number
          is_active?: boolean
          max_history?: number
          max_tokens?: number
          model?: string
          per_user_limit?: number
          presence_penalty?: number
          suggestions?: Json
          system_prompt?: string
          temperature?: number
          top_p?: number
          updated_at?: string
          updated_by?: string | null
          welcome_message?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          customer_id: string
          device_os: string | null
          device_type: string | null
          id: string
          ip_address: string | null
          name: string
          phone: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          customer_id: string
          device_os?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          name: string
          phone: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          customer_id?: string
          device_os?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          name?: string
          phone?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string | null
          id: string
          is_active: boolean | null
          percentage: number
        }
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          percentage: number
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          percentage?: number
        }
        Relationships: []
      }
      homepage_content: {
        Row: {
          created_at: string
          id: string
          logo_url: string
          name: string
          section: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string
          name: string
          section: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string
          name?: string
          section?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      iptv_settings: {
        Row: {
          api_url: string
          default_host: string
          id: number
          pack_id: string
          updated_at: string
          use_dynamic_host: boolean
        }
        Insert: {
          api_url?: string
          default_host?: string
          id?: number
          pack_id?: string
          updated_at?: string
          use_dynamic_host?: boolean
        }
        Update: {
          api_url?: string
          default_host?: string
          id?: number
          pack_id?: string
          updated_at?: string
          use_dynamic_host?: boolean
        }
        Relationships: []
      }
      match_ad_settings: {
        Row: {
          ads_enabled: boolean
          countdown_cta_text: string
          countdown_enabled: boolean
          countdown_fixture_id: number | null
          countdown_match_label: string | null
          cta_link: string
          cta_text: string
          end_card_cta: string
          end_card_enabled: boolean
          end_card_subtitle: string
          end_card_title: string
          id: number
          league_banner_enabled: boolean
          price_display: string
          promo_subtitle: string
          promo_title: string
          ticker_promo_text: string
          updated_at: string
        }
        Insert: {
          ads_enabled?: boolean
          countdown_cta_text?: string
          countdown_enabled?: boolean
          countdown_fixture_id?: number | null
          countdown_match_label?: string | null
          cta_link?: string
          cta_text?: string
          end_card_cta?: string
          end_card_enabled?: boolean
          end_card_subtitle?: string
          end_card_title?: string
          id?: number
          league_banner_enabled?: boolean
          price_display?: string
          promo_subtitle?: string
          promo_title?: string
          ticker_promo_text?: string
          updated_at?: string
        }
        Update: {
          ads_enabled?: boolean
          countdown_cta_text?: string
          countdown_enabled?: boolean
          countdown_fixture_id?: number | null
          countdown_match_label?: string | null
          cta_link?: string
          cta_text?: string
          end_card_cta?: string
          end_card_enabled?: boolean
          end_card_subtitle?: string
          end_card_title?: string
          id?: number
          league_banner_enabled?: boolean
          price_display?: string
          promo_subtitle?: string
          promo_title?: string
          ticker_promo_text?: string
          updated_at?: string
        }
        Relationships: []
      }
      match_broadcasts: {
        Row: {
          broadcaster: string | null
          broadcaster_logo: string | null
          commentator: string | null
          created_at: string
          fixture_id: number
          id: string
          league_id: number
          match_date: string
          stream_id: string | null
          updated_at: string
        }
        Insert: {
          broadcaster?: string | null
          broadcaster_logo?: string | null
          commentator?: string | null
          created_at?: string
          fixture_id: number
          id?: string
          league_id: number
          match_date?: string
          stream_id?: string | null
          updated_at?: string
        }
        Update: {
          broadcaster?: string | null
          broadcaster_logo?: string | null
          commentator?: string | null
          created_at?: string
          fixture_id?: number
          id?: string
          league_id?: number
          match_date?: string
          stream_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      name_translations: {
        Row: {
          arabic_name: string
          created_at: string | null
          id: string
          original_name: string
        }
        Insert: {
          arabic_name: string
          created_at?: string | null
          id?: string
          original_name: string
        }
        Update: {
          arabic_name?: string
          created_at?: string | null
          id?: string
          original_name?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          admin_note: string | null
          amount: number | null
          confirmed_at: string | null
          created_at: string
          currency: string | null
          customer_name: string | null
          customer_phone: string
          duration_months: number
          error_message: string | null
          id: string
          iptv_host: string | null
          iptv_password: string | null
          iptv_username: string | null
          m3u_url: string | null
          order_number: string | null
          order_type: string
          parent_order_id: string | null
          payment_method: string | null
          paypal_status: string | null
          plan_id: string | null
          platform_name: string | null
          product_name: string | null
          receipt_url: string | null
          retry_count: number | null
          salla_order_id: string | null
          salla_product_id: string | null
          status: string
          subscription_id: string | null
          tamara_order_id: string | null
          tamara_status: string | null
          updated_at: string
        }
        Insert: {
          admin_note?: string | null
          amount?: number | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string | null
          customer_name?: string | null
          customer_phone: string
          duration_months?: number
          error_message?: string | null
          id?: string
          iptv_host?: string | null
          iptv_password?: string | null
          iptv_username?: string | null
          m3u_url?: string | null
          order_number?: string | null
          order_type?: string
          parent_order_id?: string | null
          payment_method?: string | null
          paypal_status?: string | null
          plan_id?: string | null
          platform_name?: string | null
          product_name?: string | null
          receipt_url?: string | null
          retry_count?: number | null
          salla_order_id?: string | null
          salla_product_id?: string | null
          status?: string
          subscription_id?: string | null
          tamara_order_id?: string | null
          tamara_status?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string | null
          customer_name?: string | null
          customer_phone?: string
          duration_months?: number
          error_message?: string | null
          id?: string
          iptv_host?: string | null
          iptv_password?: string | null
          iptv_username?: string | null
          m3u_url?: string | null
          order_number?: string | null
          order_type?: string
          parent_order_id?: string | null
          payment_method?: string | null
          paypal_status?: string | null
          plan_id?: string | null
          platform_name?: string | null
          product_name?: string | null
          receipt_url?: string | null
          retry_count?: number | null
          salla_order_id?: string | null
          salla_product_id?: string | null
          status?: string
          subscription_id?: string | null
          tamara_order_id?: string | null
          tamara_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_parent_order_id_fkey"
            columns: ["parent_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          verified: boolean | null
        }
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          verified?: boolean | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      payment_methods_settings: {
        Row: {
          id: string
          is_enabled: boolean
          label: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          id: string
          is_enabled?: boolean
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          id?: string
          is_enabled?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      refresh_tokens: {
        Row: {
          created_at: string
          device_info: Json | null
          expires_at: string
          id: string
          phone: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          device_info?: Json | null
          expires_at: string
          id?: string
          phone: string
          token_hash: string
        }
        Update: {
          created_at?: string
          device_info?: Json | null
          expires_at?: string
          id?: string
          phone?: string
          token_hash?: string
        }
        Relationships: []
      }
      renewals: {
        Row: {
          created_at: string | null
          duration_days: number
          id: string
          iptv_username: string | null
          new_end_date: string | null
          old_end_date: string | null
          order_id: string | null
          renewed_by: string | null
          salla_order_number: string | null
        }
        Insert: {
          created_at?: string | null
          duration_days: number
          id?: string
          iptv_username?: string | null
          new_end_date?: string | null
          old_end_date?: string | null
          order_id?: string | null
          renewed_by?: string | null
          salla_order_number?: string | null
        }
        Update: {
          created_at?: string | null
          duration_days?: number
          id?: string
          iptv_username?: string | null
          new_end_date?: string | null
          old_end_date?: string | null
          order_id?: string | null
          renewed_by?: string | null
          salla_order_number?: string | null
        }
        Relationships: []
      }
      stream_channels: {
        Row: {
          created_at: string
          id: string
          iptv_stream_id: number
          name: string
          stream_url: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          iptv_stream_id: number
          name: string
          stream_url: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          iptv_stream_id?: number
          name?: string
          stream_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      streams: {
        Row: {
          created_at: string
          display_name: string
          id: string
          iptv_url: string
          status: string
          stream_url: string
        }
        Insert: {
          created_at?: string
          display_name: string
          id: string
          iptv_url: string
          status?: string
          stream_url: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          iptv_url?: string
          status?: string
          stream_url?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          badge: string | null
          created_at: string
          devices: number
          duration_months: number
          id: string
          is_active: boolean
          name: string
          price: number
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          badge?: string | null
          created_at?: string
          devices?: number
          duration_months: number
          id?: string
          is_active?: boolean
          name: string
          price: number
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          badge?: string | null
          created_at?: string
          devices?: number
          duration_months?: number
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          activated_at: string | null
          created_at: string
          duration_months: number
          expires_at: string | null
          host: string | null
          id: string
          iptv_sub_id: string | null
          m3u_link: string | null
          package_name: string | null
          password: string | null
          phone: string
          salla_order_id: string | null
          salla_product_id: string | null
          status: string
          updated_at: string
          username: string | null
        }
        Insert: {
          activated_at?: string | null
          created_at?: string
          duration_months?: number
          expires_at?: string | null
          host?: string | null
          id?: string
          iptv_sub_id?: string | null
          m3u_link?: string | null
          package_name?: string | null
          password?: string | null
          phone: string
          salla_order_id?: string | null
          salla_product_id?: string | null
          status?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          duration_months?: number
          expires_at?: string | null
          host?: string | null
          id?: string
          iptv_sub_id?: string | null
          m3u_link?: string | null
          package_name?: string | null
          password?: string | null
          phone?: string
          salla_order_id?: string | null
          salla_product_id?: string | null
          status?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      tabby_payments: {
        Row: {
          amount: string
          created_at: string | null
          currency: string | null
          id: string
          order_id: string
          status: string | null
          tabby_payment_id: string | null
          tabby_session_id: string | null
          updated_at: string | null
        }
        Insert: {
          amount: string
          created_at?: string | null
          currency?: string | null
          id?: string
          order_id: string
          status?: string | null
          tabby_payment_id?: string | null
          tabby_session_id?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: string
          created_at?: string | null
          currency?: string | null
          id?: string
          order_id?: string
          status?: string | null
          tabby_payment_id?: string | null
          tabby_session_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      telegram_ai_instructions: {
        Row: {
          created_at: string
          id: string
          instruction: string
          is_active: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          instruction: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          instruction?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      telegram_templates: {
        Row: {
          category: string
          created_at: string
          id: string
          label: string
          sort_order: number
          template: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          id: string
          label: string
          sort_order?: number
          template: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          label?: string
          sort_order?: number
          template?: string
          updated_at?: string
        }
        Relationships: []
      }
      tweet_templates: {
        Row: {
          id: string
          label: string
          template: string
          updated_at: string
        }
        Insert: {
          id: string
          label: string
          template: string
          updated_at?: string
        }
        Update: {
          id?: string
          label?: string
          template?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_iptv_credentials: {
        Row: {
          created_at: string
          id: string
          password: string
          server_url: string
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          created_at?: string
          id?: string
          password: string
          server_url: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          password?: string
          server_url?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_logs: {
        Row: {
          created_at: string
          event_type: string | null
          headers: Json | null
          id: string
          payload: Json | null
          source: string | null
        }
        Insert: {
          created_at?: string
          event_type?: string | null
          headers?: Json | null
          id?: string
          payload?: Json | null
          source?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string | null
          headers?: Json | null
          id?: string
          payload?: Json | null
          source?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
