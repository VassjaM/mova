// Hand-written for phase 3. Replace with `supabase gen types` once the CLI is linked.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          role: string
          show_on_dashboard: boolean
          username: string
        }
        // Inserts and deletes are closed for the API (the sign-up trigger creates profiles)
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          role?: string
          show_on_dashboard?: boolean
          username: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          role?: string
          show_on_dashboard?: boolean
          username?: string
        }
        Relationships: []
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          note: string | null
          revoked_at: string | null
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          note?: string | null
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          note?: string | null
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'invites_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'invites_used_by_fkey'
            columns: ['used_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      muscle_groups: {
        Row: { key: string; label: string; sort_order: number }
        // Written by migrations only (no insert/update grants)
        Insert: { key: string; label: string; sort_order: number }
        Update: { key?: string; label?: string; sort_order?: number }
        Relationships: []
      }
      exercises: {
        Row: {
          id: string
          user_id: string | null
          slug: string | null
          name: string
          kind: string
          muscle_group: string | null
          allows_added_weight: boolean
          archived_at: string | null
          created_at: string
        }
        // The API may only insert these four columns; user_id comes from the column default
        Insert: {
          name: string
          kind: string
          muscle_group?: string | null
          allows_added_weight?: boolean
        }
        Update: { name?: string; muscle_group?: string | null; archived_at?: string | null }
        Relationships: [
          {
            foreignKeyName: 'exercises_muscle_group_fkey'
            columns: ['muscle_group']
            isOneToOne: false
            referencedRelation: 'muscle_groups'
            referencedColumns: ['key']
          },
        ]
      }
      workouts: {
        Row: {
          id: string
          user_id: string
          workout_date: string
          time_zone: string
          week_start: string // generated column
          title: string | null
          note: string | null
          started_at: string | null
          finished_at: string | null
          body_weight_kg: number | null
          created_at: string
        }
        // No insert or update grant: save_workout is the only write path
        Insert: never
        Update: never
        Relationships: []
      }
      workout_sets: {
        Row: {
          id: string
          workout_id: string
          user_id: string
          exercise_id: string
          position: number
          set_number: number
          reps: number | null
          weight_kg: number | null
          added_weight_kg: number | null
          duration_sec: number | null
          logged_at: string
        }
        // Written by save_workout only
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: 'workout_sets_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'workout_sets_workout_id_user_id_fkey'
            columns: ['workout_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'workouts'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      profiles_private: {
        Row: { user_id: string; body_weight_kg: number | null }
        // user_id is filled by the column default (auth.uid())
        Insert: { body_weight_kg?: number | null }
        Update: { body_weight_kg?: number | null }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_signup: {
        Args: { p_code: string; p_username?: string }
        Returns: Json
      }
      is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      save_workout: {
        Args: { p_workout: Json }
        Returns: string
      }
      last_sets: {
        Args: { p_exercise_ids?: string[] | null }
        Returns: {
          exercise_id: string
          set_number: number
          reps: number | null
          weight_kg: number | null
          added_weight_kg: number | null
          duration_sec: number | null
          workout_date: string
        }[]
      }
      workout_summaries: {
        Args: { p_before_week?: string | null; p_weeks?: number }
        Returns: {
          id: string
          workout_date: string
          week_start: string
          title: string | null
          started_at: string | null
          finished_at: string | null
          exercise_count: number
          set_count: number
          volume_kg: number
          muscle_groups: string[] | null
          exercise_names: string[] | null
        }[]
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
