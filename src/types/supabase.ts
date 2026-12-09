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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      area_lock_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          name: string | null
          reason: string | null
          restaurant_id: string
          service_area_id: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          name?: string | null
          reason?: string | null
          restaurant_id: string
          service_area_id: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          name?: string | null
          reason?: string | null
          restaurant_id?: string
          service_area_id?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "area_lock_periods_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "area_lock_periods_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_rules: {
        Row: {
          booking_before_closing: number
          booking_duration: number
          buffer_time: number
          cancellation_window_days: number
          cancellation_window_hours: number
          created_at: string
          default_guests: number
          delay_validity: number
          future_booking_window: number
          id: string
          max_guests_online: number
          min_guests: number
          min_time_before_slot: number
          reminder_intervals: number[]
          restaurant_id: string
          service_area_id: string
          thank_you_email: boolean
          updated_at: string
          waitlist_confirmation_window: number
          waitlist_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          booking_before_closing?: number
          booking_duration?: number
          buffer_time?: number
          cancellation_window_days?: number
          cancellation_window_hours?: number
          created_at?: string
          default_guests?: number
          delay_validity?: number
          future_booking_window?: number
          id?: string
          max_guests_online?: number
          min_guests?: number
          min_time_before_slot?: number
          reminder_intervals?: number[]
          restaurant_id: string
          service_area_id: string
          thank_you_email?: boolean
          updated_at?: string
          waitlist_confirmation_window?: number
          waitlist_enabled?: boolean
        }
        Update: {
          booking_before_closing?: number
          booking_duration?: number
          buffer_time?: number
          cancellation_window_days?: number
          cancellation_window_hours?: number
          created_at?: string
          default_guests?: number
          delay_validity?: number
          future_booking_window?: number
          id?: string
          max_guests_online?: number
          min_guests?: number
          min_time_before_slot?: number
          reminder_intervals?: number[]
          restaurant_id?: string
          service_area_id?: string
          thank_you_email?: boolean
          updated_at?: string
          waitlist_confirmation_window?: number
          waitlist_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "booking_rules_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_rules_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: true
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_tables: {
        Row: {
          booking_id: string
          created_at: string
          id: string
          restaurant_id: string
          table_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          id?: string
          restaurant_id: string
          table_id: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          id?: string
          restaurant_id?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_tables_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_tables_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          access_token: string
          allergens: string[] | null
          allergy_note: string | null
          area_wish: string | null
          booking_date: string
          booking_number: string
          cancellation_reason: string | null
          cancelled_at: string | null
          company_name: string | null
          confirmed_at: string | null
          consent_at: string | null
          created_at: string
          delay_notified_at: string | null
          end_time: string
          erased_at: string | null
          expiry_handled_at: string | null
          guest_id: string | null
          guest_message: string | null
          id: string
          internal_notes: string | null
          is_delayed: boolean
          is_walkin: boolean | null
          language: string
          marks: Json | null
          newsletter: boolean
          notes: string | null
          occasion: string | null
          over_limit: boolean
          package_cents: number | null
          package_count: number | null
          package_id: string | null
          paid_at: string | null
          party_size: number
          payment_due_at: string | null
          previous_status: string | null
          reminder_sent_at: string | null
          restaurant_id: string
          service_area_id: string | null
          source: string
          spend_amount: number | null
          start_time: string
          status: string
          table_note: string | null
          updated_at: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          allergens?: string[] | null
          allergy_note?: string | null
          area_wish?: string | null
          booking_date: string
          booking_number?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          company_name?: string | null
          confirmed_at?: string | null
          consent_at?: string | null
          created_at?: string
          delay_notified_at?: string | null
          end_time: string
          erased_at?: string | null
          expiry_handled_at?: string | null
          guest_id?: string | null
          guest_message?: string | null
          id?: string
          internal_notes?: string | null
          is_delayed?: boolean
          is_walkin?: boolean | null
          language?: string
          marks?: Json | null
          newsletter?: boolean
          notes?: string | null
          occasion?: string | null
          over_limit?: boolean
          package_cents?: number | null
          package_count?: number | null
          package_id?: string | null
          paid_at?: string | null
          party_size: number
          payment_due_at?: string | null
          previous_status?: string | null
          reminder_sent_at?: string | null
          restaurant_id: string
          service_area_id?: string | null
          source?: string
          spend_amount?: number | null
          start_time: string
          status?: string
          table_note?: string | null
          updated_at?: string
          voucher_id?: string | null
        }
        Update: {
          access_token?: string
          allergens?: string[] | null
          allergy_note?: string | null
          area_wish?: string | null
          booking_date?: string
          booking_number?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          company_name?: string | null
          confirmed_at?: string | null
          consent_at?: string | null
          created_at?: string
          delay_notified_at?: string | null
          end_time?: string
          erased_at?: string | null
          expiry_handled_at?: string | null
          guest_id?: string | null
          guest_message?: string | null
          id?: string
          internal_notes?: string | null
          is_delayed?: boolean
          is_walkin?: boolean | null
          language?: string
          marks?: Json | null
          newsletter?: boolean
          notes?: string | null
          occasion?: string | null
          over_limit?: boolean
          package_cents?: number | null
          package_count?: number | null
          package_id?: string | null
          paid_at?: string | null
          party_size?: number
          payment_due_at?: string | null
          previous_status?: string | null
          reminder_sent_at?: string | null
          restaurant_id?: string
          service_area_id?: string | null
          source?: string
          spend_amount?: number | null
          start_time?: string
          status?: string
          table_note?: string | null
          updated_at?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      closed_dates: {
        Row: {
          created_at: string
          date_from: string
          date_to: string
          id: string
          reason: string | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_from: string
          date_to: string
          id?: string
          reason?: string | null
          restaurant_id: string
        }
        Update: {
          created_at?: string
          date_from?: string
          date_to?: string
          id?: string
          reason?: string | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "closed_dates_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      event_signups: {
        Row: {
          access_token: string
          amount_cents: number
          arrival_time: string | null
          checked_in_at: string | null
          consent_at: string | null
          created_at: string
          email: string | null
          erased_at: string | null
          event_id: string
          expiry_handled_at: string | null
          guest_id: string | null
          hold_expires_at: string | null
          id: string
          language: string
          name: string
          note: string | null
          paid_at: string | null
          payment_method: string
          phone: string | null
          places: number
          reference: string
          restaurant_id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          amount_cents: number
          arrival_time?: string | null
          checked_in_at?: string | null
          consent_at?: string | null
          created_at?: string
          email?: string | null
          erased_at?: string | null
          event_id: string
          expiry_handled_at?: string | null
          guest_id?: string | null
          hold_expires_at?: string | null
          id?: string
          language?: string
          name: string
          note?: string | null
          paid_at?: string | null
          payment_method: string
          phone?: string | null
          places: number
          reference: string
          restaurant_id: string
          state: string
        }
        Update: {
          access_token?: string
          amount_cents?: number
          arrival_time?: string | null
          checked_in_at?: string | null
          consent_at?: string | null
          created_at?: string
          email?: string | null
          erased_at?: string | null
          event_id?: string
          expiry_handled_at?: string | null
          guest_id?: string | null
          hold_expires_at?: string | null
          id?: string
          language?: string
          name?: string
          note?: string | null
          paid_at?: string | null
          payment_method?: string
          phone?: string | null
          places?: number
          reference?: string
          restaurant_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_signups_event_id_restaurant_id_fkey"
            columns: ["event_id", "restaurant_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "restaurant_id"]
          },
          {
            foreignKeyName: "event_signups_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_signups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          arrival_times: string[]
          capacity: number | null
          closes_hours: number
          courses: number | null
          cover_image: string | null
          created_at: string
          custom_fields: Json | null
          daily_limit: number | null
          date: string | null
          id: string
          is_public: boolean
          kind: string
          locked_area_ids: string[] | null
          max_places: number
          min_places: number
          name: string
          notes: string | null
          payment_days: number
          people_per_package: number
          pictures: string[]
          price_cents: number | null
          price_mode: string
          restaurant_id: string
          signups_closed: boolean
          span: string
          status: string
          texts: NonNullable<Json>
          time_end: string | null
          time_start: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
          vat_rate: number
          waiting_list: boolean
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          arrival_times?: string[]
          capacity?: number | null
          closes_hours?: number
          courses?: number | null
          cover_image?: string | null
          created_at?: string
          custom_fields?: Json | null
          daily_limit?: number | null
          date?: string | null
          id?: string
          is_public?: boolean
          kind?: string
          locked_area_ids?: string[] | null
          max_places?: number
          min_places?: number
          name: string
          notes?: string | null
          payment_days?: number
          people_per_package?: number
          pictures?: string[]
          price_cents?: number | null
          price_mode?: string
          restaurant_id: string
          signups_closed?: boolean
          span?: string
          status?: string
          texts?: NonNullable<Json>
          time_end?: string | null
          time_start?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
          vat_rate?: number
          waiting_list?: boolean
          weekdays?: number[]
        }
        Update: {
          arrival_times?: string[]
          capacity?: number | null
          closes_hours?: number
          courses?: number | null
          cover_image?: string | null
          created_at?: string
          custom_fields?: Json | null
          daily_limit?: number | null
          date?: string | null
          id?: string
          is_public?: boolean
          kind?: string
          locked_area_ids?: string[] | null
          max_places?: number
          min_places?: number
          name?: string
          notes?: string | null
          payment_days?: number
          people_per_package?: number
          pictures?: string[]
          price_cents?: number | null
          price_mode?: string
          restaurant_id?: string
          signups_closed?: boolean
          span?: string
          status?: string
          texts?: NonNullable<Json>
          time_end?: string | null
          time_start?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
          vat_rate?: number
          waiting_list?: boolean
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_book: {
        Row: {
          aliases: string[]
          allergies: string | null
          birthday: string | null
          country: string | null
          created_at: string
          diet: string | null
          email: string | null
          favourite_dish: string | null
          favourite_wine: string | null
          id: string
          language: string | null
          name: string
          notes: string | null
          phone: string | null
          restaurant_id: string
          seating: string | null
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          allergies?: string | null
          birthday?: string | null
          country?: string | null
          created_at?: string
          diet?: string | null
          email?: string | null
          favourite_dish?: string | null
          favourite_wine?: string | null
          id?: string
          language?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          restaurant_id: string
          seating?: string | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          aliases?: string[]
          allergies?: string | null
          birthday?: string | null
          country?: string | null
          created_at?: string
          diet?: string | null
          email?: string | null
          favourite_dish?: string | null
          favourite_wine?: string | null
          id?: string
          language?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          restaurant_id?: string
          seating?: string | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_book_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_limits: {
        Row: {
          date: string
          guests: number
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          date: string
          guests: number
          restaurant_id: string
        }
        Update: {
          date?: string
          guests?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_limits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          allergens: string[] | null
          anniversary: string | null
          auth_id: string | null
          auth_user_id: string | null
          birthday: string | null
          company: string | null
          company_position: string | null
          company_tax_id: string | null
          created_at: string
          dietary_type: string | null
          email: string | null
          favourite_food: Json | null
          favourite_wine: Json | null
          first_name: string
          id: string
          internal_notes: string | null
          last_name: string
          lifetime_spend: number | null
          locale: string | null
          loyalty_tier: string | null
          marketing_consent: boolean
          phone: string | null
          seating_preference: string | null
          total_visits: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergens?: string[] | null
          anniversary?: string | null
          auth_id?: string | null
          auth_user_id?: string | null
          birthday?: string | null
          company?: string | null
          company_position?: string | null
          company_tax_id?: string | null
          created_at?: string
          dietary_type?: string | null
          email?: string | null
          favourite_food?: Json | null
          favourite_wine?: Json | null
          first_name: string
          id?: string
          internal_notes?: string | null
          last_name: string
          lifetime_spend?: number | null
          locale?: string | null
          loyalty_tier?: string | null
          marketing_consent?: boolean
          phone?: string | null
          seating_preference?: string | null
          total_visits?: number | null
          updated_at?: string
        }
        Update: {
          allergens?: string[] | null
          anniversary?: string | null
          auth_id?: string | null
          auth_user_id?: string | null
          birthday?: string | null
          company?: string | null
          company_position?: string | null
          company_tax_id?: string | null
          created_at?: string
          dietary_type?: string | null
          email?: string | null
          favourite_food?: Json | null
          favourite_wine?: Json | null
          first_name?: string
          id?: string
          internal_notes?: string | null
          last_name?: string
          lifetime_spend?: number | null
          locale?: string | null
          loyalty_tier?: string | null
          marketing_consent?: boolean
          phone?: string | null
          seating_preference?: string | null
          total_visits?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          audience: string
          booking_id: string | null
          created_at: string
          error: string | null
          id: string
          language: string
          provider_id: string | null
          recipient: string
          restaurant_id: string
          sent_at: string | null
          signup_id: string | null
          status: string
          type: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience: string
          booking_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          language: string
          provider_id?: string | null
          recipient: string
          restaurant_id: string
          sent_at?: string | null
          signup_id?: string | null
          status?: string
          type: string
          voucher_id?: string | null
        }
        Update: {
          audience?: string
          booking_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          language?: string
          provider_id?: string | null
          recipient?: string
          restaurant_id?: string
          sent_at?: string | null
          signup_id?: string | null
          status?: string
          type?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "event_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      number_series: {
        Row: {
          last_number: number
          restaurant_id: string
          series: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_number: number
          restaurant_id: string
          series: string
          year: number
        }
        Update: {
          last_number?: number
          restaurant_id?: string
          series?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "number_series_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          holidays: NonNullable<Json>
          rest: NonNullable<Json>
          restaurant_id: string
          slot_interval: number
          summer: NonNullable<Json>
          summer_from: string
          summer_to: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          holidays: NonNullable<Json>
          rest: NonNullable<Json>
          restaurant_id: string
          slot_interval: number
          summer: NonNullable<Json>
          summer_from: string
          summer_to: string
          updated_at?: string
        }
        Update: {
          holidays?: NonNullable<Json>
          rest?: NonNullable<Json>
          restaurant_id?: string
          slot_interval?: number
          summer?: NonNullable<Json>
          summer_from?: string
          summer_to?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opening_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          is_active: boolean
          last_name: string | null
          restaurant_id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id: string
          is_active?: boolean
          last_name?: string | null
          restaurant_id: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          is_active?: boolean
          last_name?: string | null
          restaurant_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          available_languages: string[] | null
          bank_account_holder: string | null
          bank_bic: string | null
          bank_iban: string | null
          bank_name: string | null
          business_name: string | null
          city: string | null
          country: string
          cover_url: string | null
          created_at: string
          currency: string | null
          default_language: string | null
          email: string | null
          guest_limit: number
          guests_choose_area: boolean
          hide_closed_days: boolean | null
          id: string
          is_active: boolean
          locale: string
          logo_url: string | null
          name: string
          notify_booking_cancelled: boolean
          notify_events: boolean
          notify_new_booking: boolean
          notify_voucher_order: boolean
          notify_voucher_paid: boolean
          notify_voucher_unpaid: boolean
          phone: string | null
          postal_code: string | null
          slug: string
          table_booking_enabled: boolean
          terrace_from: string
          terrace_to: string
          time_format: string | null
          timezone: string
          updated_at: string
          upn_purpose_code: string
          vat_id: string | null
          vouchers_enabled: boolean
          week_start: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          available_languages?: string[] | null
          bank_account_holder?: string | null
          bank_bic?: string | null
          bank_iban?: string | null
          bank_name?: string | null
          business_name?: string | null
          city?: string | null
          country?: string
          cover_url?: string | null
          created_at?: string
          currency?: string | null
          default_language?: string | null
          email?: string | null
          guest_limit?: number
          guests_choose_area?: boolean
          hide_closed_days?: boolean | null
          id?: string
          is_active?: boolean
          locale?: string
          logo_url?: string | null
          name: string
          notify_booking_cancelled?: boolean
          notify_events?: boolean
          notify_new_booking?: boolean
          notify_voucher_order?: boolean
          notify_voucher_paid?: boolean
          notify_voucher_unpaid?: boolean
          phone?: string | null
          postal_code?: string | null
          slug: string
          table_booking_enabled?: boolean
          terrace_from?: string
          terrace_to?: string
          time_format?: string | null
          timezone?: string
          updated_at?: string
          upn_purpose_code?: string
          vat_id?: string | null
          vouchers_enabled?: boolean
          week_start?: string | null
        }
        Update: {
          address?: string | null
          available_languages?: string[] | null
          bank_account_holder?: string | null
          bank_bic?: string | null
          bank_iban?: string | null
          bank_name?: string | null
          business_name?: string | null
          city?: string | null
          country?: string
          cover_url?: string | null
          created_at?: string
          currency?: string | null
          default_language?: string | null
          email?: string | null
          guest_limit?: number
          guests_choose_area?: boolean
          hide_closed_days?: boolean | null
          id?: string
          is_active?: boolean
          locale?: string
          logo_url?: string | null
          name?: string
          notify_booking_cancelled?: boolean
          notify_events?: boolean
          notify_new_booking?: boolean
          notify_voucher_order?: boolean
          notify_voucher_paid?: boolean
          notify_voucher_unpaid?: boolean
          phone?: string | null
          postal_code?: string | null
          slug?: string
          table_booking_enabled?: boolean
          terrace_from?: string
          terrace_to?: string
          time_format?: string | null
          timezone?: string
          updated_at?: string
          upn_purpose_code?: string
          vat_id?: string | null
          vouchers_enabled?: boolean
          week_start?: string | null
        }
        Relationships: []
      }
      service_areas: {
        Row: {
          capacity: number | null
          code_prefix: string
          created_at: string
          description: string | null
          first_number: number
          id: string
          is_active: boolean
          is_bookable_online: boolean
          is_indoor: boolean
          name: string
          restaurant_id: string
          slug: string | null
          sort_order: number
          substitute_area_id: string | null
          table_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          code_prefix?: string
          created_at?: string
          description?: string | null
          first_number?: number
          id?: string
          is_active?: boolean
          is_bookable_online?: boolean
          is_indoor?: boolean
          name: string
          restaurant_id: string
          slug?: string | null
          sort_order?: number
          substitute_area_id?: string | null
          table_count?: number
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          code_prefix?: string
          created_at?: string
          description?: string | null
          first_number?: number
          id?: string
          is_active?: boolean
          is_bookable_online?: boolean
          is_indoor?: boolean
          name?: string
          restaurant_id?: string
          slug?: string | null
          sort_order?: number
          substitute_area_id?: string | null
          table_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_areas_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_areas_substitute_area_id_fkey"
            columns: ["substitute_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      special_days: {
        Row: {
          close_time: string | null
          created_at: string
          date: string
          date_end: string | null
          id: string
          is_recurring: boolean
          name: string
          open_time: string | null
          pause_from: string | null
          pause_to: string | null
          restaurant_id: string
          service_area_id: string | null
          slot_interval: number | null
          type: string
          updated_at: string
          weather_status: string | null
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          created_at?: string
          date: string
          date_end?: string | null
          id?: string
          is_recurring?: boolean
          name: string
          open_time?: string | null
          pause_from?: string | null
          pause_to?: string | null
          restaurant_id: string
          service_area_id?: string | null
          slot_interval?: number | null
          type: string
          updated_at?: string
          weather_status?: string | null
        }
        Update: {
          close_time?: string | null
          created_at?: string
          date?: string
          date_end?: string | null
          id?: string
          is_recurring?: boolean
          name?: string
          open_time?: string | null
          pause_from?: string | null
          pause_to?: string | null
          restaurant_id?: string
          service_area_id?: string | null
          slot_interval?: number | null
          type?: string
          updated_at?: string
          weather_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "special_days_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_days_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      table_combination_members: {
        Row: {
          combination_id: string
          table_id: string
        }
        ComputedFields: never
        Insert: {
          combination_id: string
          table_id: string
        }
        Update: {
          combination_id?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_combination_members_combination_id_fkey"
            columns: ["combination_id"]
            isOneToOne: false
            referencedRelation: "table_combinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_combination_members_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      table_combinations: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_seats: number
          min_seats: number
          name: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_seats: number
          min_seats: number
          name?: string | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_seats?: number
          min_seats?: number
          name?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_combinations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          allow_multi: boolean
          created_at: string
          floor_plan_rotation: number | null
          floor_plan_x: number | null
          floor_plan_y: number | null
          id: string
          is_active: boolean
          is_active_online: boolean
          max_seats: number
          min_seats: number
          name: string
          nickname: string | null
          restaurant_id: string
          seats: number
          service_area_id: string
          shape: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_multi?: boolean
          created_at?: string
          floor_plan_rotation?: number | null
          floor_plan_x?: number | null
          floor_plan_y?: number | null
          id?: string
          is_active?: boolean
          is_active_online?: boolean
          max_seats?: number
          min_seats?: number
          name: string
          nickname?: string | null
          restaurant_id: string
          seats?: number
          service_area_id: string
          shape?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          allow_multi?: boolean
          created_at?: string
          floor_plan_rotation?: number | null
          floor_plan_x?: number | null
          floor_plan_y?: number | null
          id?: string
          is_active?: boolean
          is_active_online?: boolean
          max_seats?: number
          min_seats?: number
          name?: string
          nickname?: string | null
          restaurant_id?: string
          seats?: number
          service_area_id?: string
          shape?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tables_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      voucher_drafts: {
        Row: {
          created_at: string
          draft: NonNullable<Json>
          id: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft: NonNullable<Json>
          id: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_drafts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      voucher_settings: {
        Row: {
          first_number: number | null
          first_year: number | null
          mail_buyer: boolean
          menu_5_cents: number
          menu_7_cents: number
          menu_9_cents: number
          night_cents: number
          offer_menu: boolean
          offer_pickup: boolean
          offer_post: boolean
          offer_stay: boolean
          offer_value: boolean
          offer_wine: boolean
          order_days: number
          pairings: NonNullable<Json>
          post_cents: number
          practice: boolean
          receipt_title: string
          restaurant_id: string
          updated_at: string
          value_max_cents: number
          value_min_cents: number
          value_step_cents: number
          wine_glass_cents: number
        }
        ComputedFields: never
        Insert: {
          first_number?: number | null
          first_year?: number | null
          mail_buyer?: boolean
          menu_5_cents?: number
          menu_7_cents?: number
          menu_9_cents?: number
          night_cents?: number
          offer_menu?: boolean
          offer_pickup?: boolean
          offer_post?: boolean
          offer_stay?: boolean
          offer_value?: boolean
          offer_wine?: boolean
          order_days?: number
          pairings?: NonNullable<Json>
          post_cents?: number
          practice?: boolean
          receipt_title?: string
          restaurant_id: string
          updated_at?: string
          value_max_cents?: number
          value_min_cents?: number
          value_step_cents?: number
          wine_glass_cents?: number
        }
        Update: {
          first_number?: number | null
          first_year?: number | null
          mail_buyer?: boolean
          menu_5_cents?: number
          menu_7_cents?: number
          menu_9_cents?: number
          night_cents?: number
          offer_menu?: boolean
          offer_pickup?: boolean
          offer_post?: boolean
          offer_stay?: boolean
          offer_value?: boolean
          offer_wine?: boolean
          order_days?: number
          pairings?: NonNullable<Json>
          post_cents?: number
          practice?: boolean
          receipt_title?: string
          restaurant_id?: string
          updated_at?: string
          value_max_cents?: number
          value_min_cents?: number
          value_step_cents?: number
          wine_glass_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "voucher_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      vouchers: {
        Row: {
          access_token: string
          amount: number | null
          buyer_email: string
          buyer_name: string
          buyer_note: string | null
          buyer_phone: string | null
          code: string | null
          consent_at: string | null
          courses: number | null
          created_at: string
          dedication: string | null
          delivery_address: Json | null
          delivery_type: string
          erased_at: string | null
          expires_at: string | null
          expiry_handled_at: string | null
          guests: number | null
          hotel_addon: boolean
          id: string
          is_gift: boolean
          is_practice: boolean
          issued_at: string | null
          language: string
          lines: Json | null
          newsletter: boolean
          nights: number | null
          order_number: string | null
          paid_note: string | null
          paid_on: string | null
          pay_until: string | null
          price_cents: number | null
          price_parts: Json | null
          receipt: Json | null
          recipient_name: string | null
          redeemed_at: string | null
          redeemed_by_guest_id: string | null
          request_id: string | null
          restaurant_id: string
          seller: Json | null
          status: string
          type: string
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voucher_number: string | null
          wine_guests: number | null
          wines: number | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          amount?: number | null
          buyer_email: string
          buyer_name: string
          buyer_note?: string | null
          buyer_phone?: string | null
          code?: never
          consent_at?: string | null
          courses?: number | null
          created_at?: string
          dedication?: string | null
          delivery_address?: Json | null
          delivery_type?: string
          erased_at?: string | null
          expires_at?: string | null
          expiry_handled_at?: string | null
          guests?: number | null
          hotel_addon?: boolean
          id?: string
          is_gift?: boolean
          is_practice?: boolean
          issued_at?: string | null
          language?: string
          lines?: Json | null
          newsletter?: boolean
          nights?: number | null
          order_number?: string | null
          paid_note?: string | null
          paid_on?: string | null
          pay_until?: string | null
          price_cents?: number | null
          price_parts?: Json | null
          receipt?: Json | null
          recipient_name?: string | null
          redeemed_at?: string | null
          redeemed_by_guest_id?: string | null
          request_id?: string | null
          restaurant_id: string
          seller?: Json | null
          status?: string
          type: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voucher_number?: string | null
          wine_guests?: number | null
          wines?: number | null
        }
        Update: {
          access_token?: string
          amount?: number | null
          buyer_email?: string
          buyer_name?: string
          buyer_note?: string | null
          buyer_phone?: string | null
          code?: never
          consent_at?: string | null
          courses?: number | null
          created_at?: string
          dedication?: string | null
          delivery_address?: Json | null
          delivery_type?: string
          erased_at?: string | null
          expires_at?: string | null
          expiry_handled_at?: string | null
          guests?: number | null
          hotel_addon?: boolean
          id?: string
          is_gift?: boolean
          is_practice?: boolean
          issued_at?: string | null
          language?: string
          lines?: Json | null
          newsletter?: boolean
          nights?: number | null
          order_number?: string | null
          paid_note?: string | null
          paid_on?: string | null
          pay_until?: string | null
          price_cents?: number | null
          price_parts?: Json | null
          receipt?: Json | null
          recipient_name?: string | null
          redeemed_at?: string | null
          redeemed_by_guest_id?: string | null
          request_id?: string | null
          restaurant_id?: string
          seller?: Json | null
          status?: string
          type?: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voucher_number?: string | null
          wine_guests?: number | null
          wines?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vouchers_redeemed_by_guest_id_fkey"
            columns: ["redeemed_by_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vouchers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist: {
        Row: {
          confirmation_deadline: string | null
          created_at: string
          guest_id: string | null
          id: string
          notified_at: string | null
          party_size: number
          preferred_date: string
          preferred_time: string | null
          restaurant_id: string
          service_area_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmation_deadline?: string | null
          created_at?: string
          guest_id?: string | null
          id?: string
          notified_at?: string | null
          party_size: number
          preferred_date: string
          preferred_time?: string | null
          restaurant_id: string
          service_area_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          confirmation_deadline?: string | null
          created_at?: string
          guest_id?: string | null
          id?: string
          notified_at?: string | null
          party_size?: number
          preferred_date?: string
          preferred_time?: string | null
          restaurant_id?: string
          service_area_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_schedules: {
        Row: {
          close_time: string | null
          created_at: string
          day_of_week: number
          id: string
          is_open: boolean
          open_time: string | null
          pause_from: string | null
          pause_to: string | null
          restaurant_id: string
          service_area_id: string
          slot_interval: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          created_at?: string
          day_of_week: number
          id?: string
          is_open?: boolean
          open_time?: string | null
          pause_from?: string | null
          pause_to?: string | null
          restaurant_id: string
          service_area_id: string
          slot_interval?: number
          updated_at?: string
        }
        Update: {
          close_time?: string | null
          created_at?: string
          day_of_week?: number
          id?: string
          is_open?: boolean
          open_time?: string | null
          pause_from?: string | null
          pause_to?: string | null
          restaurant_id?: string
          service_area_id?: string
          slot_interval?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_schedules_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_schedules_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      event_totals: {
        Row: {
          event_id: string | null
          paid_cents: number | null
          restaurant_id: string | null
          taken: number | null
          unpaid_cents: number | null
          waiting: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "event_signups_event_id_restaurant_id_fkey"
            columns: ["event_id", "restaurant_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "restaurant_id"]
          },
          {
            foreignKeyName: "event_signups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      cancel_event: {
        Args: { p_event_id: string; p_restaurant_id: string }
        Returns: string[]
      }
      clear_old_guest_notes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_old_voucher_drafts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      erase_guest: {
        Args: {
          p_entry: string
          p_guests: string[]
          p_restaurant_id: string
          p_signups: string[]
          p_vouchers: string[]
        }
        Returns: undefined
      }
      event_guests_on: {
        Args: { p_date: string; p_except?: string; p_restaurant_id: string }
        Returns: number
      }
      expire_unpaid_bookings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_unpaid_signups: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_unpaid_vouchers: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      guest_book_data: { Args: Record<PropertyKey, never>; Returns: Json }
      guest_export: {
        Args: {
          p_entry: string
          p_guests: string[]
          p_signups: string[]
          p_vouchers: string[]
        }
        Returns: Json
      }
      is_booking_number: {
        Args: { number: string; word: string }
        Returns: boolean
      }
      is_same_guest: {
        Args: {
          aliases: string[]
          email: string
          entry_email: string
          entry_name: string
          entry_phone: string
          name: string
          phone: string
        }
        Returns: boolean
      }
      phone_key: { Args: { value: string }; Returns: string }
      save_service_areas: {
        Args: {
          guests_choose: boolean
          rooms: Json
          season_from: string
          season_to: string
        }
        Returns: undefined
      }
      save_voucher_settings: {
        Args: {
          p_enabled: boolean
          p_first_number: number
          p_restaurant_id: string
          p_settings: Json
        }
        Returns: undefined
      }
      search_fold: { Args: { value: string }; Returns: string }
      search_matches: {
        Args: {
          haystack: string
          number?: string
          phone: string
          query: string
        }
        Returns: boolean
      }
      search_phone: { Args: { value: string }; Returns: string }
      search_restaurant: {
        Args: { query: string }
        Returns: {
          detail: string
          email: string
          id: string
          kind: string
          number: string
          on_date: string
          party_size: number
          phone: string
          rank: number
          starts_at: string
          status: string
          title: string
        }[]
      }
      suggest_guests: {
        Args: { p_query: string }
        Returns: {
          email: string
          language: string
          name: string
          phone: string
        }[]
      }
      take_gift_number: {
        Args: { p_practice: boolean; p_restaurant_id: string }
        Returns: string
      }
      take_number: {
        Args: { p_at?: string; p_restaurant_id: string; p_series: string }
        Returns: string
      }
      voucher_numbers: { Args: { p_restaurant_id: string }; Returns: Json }
      voucher_seller: { Args: { p_restaurant_id: string }; Returns: Json }
    }
    Enums: {
      user_role: "manager"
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
      user_role: ["manager"],
    },
  },
} as const
