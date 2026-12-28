// Hand-written (phases 3-5). Replace with `supabase gen types` once the CLI is linked.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

/** One cardio activity of a workout as returned by workout_summaries* (spec 12 §9.5). */
export interface CardioSummary {
  exercise_id: string
  name: string
  metric: string
  entries: number
  /** Summed metres, null when no entry had a distance. */
  distance_m: number | null
  duration_sec: number
}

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
          cardio_metric: string | null // cardio only: km_pace, km_speed, m_pace100, m_pace500, time
          indoor_option: string | null // cardio only, global activities only: treadmill, indoor_bike, pool
        }
        // The API may only insert these five columns; user_id comes from the column default
        Insert: {
          name: string
          kind: string
          muscle_group?: string | null
          allows_added_weight?: boolean
          cardio_metric?: string | null
        }
        // Type columns are updatable for own, never-logged exercises (guard trigger, spec 18)
        Update: {
          name?: string
          muscle_group?: string | null
          archived_at?: string | null
          kind?: string
          allows_added_weight?: boolean
          cardio_metric?: string | null
        }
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
          body_weight_kg: number | null // phase 4 snapshot, no longer read (spec 07 §7.1)
          routine_id: string | null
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
          distance_m: number | null // cardio only, integer metres
          indoor: boolean | null // cardio only: treadmill / indoor bike / pool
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
      weekly_goals: {
        Row: { user_id: string; week_start: string; target: number | null; updated_at: string }
        // Written only by set_weekly_goal (no write grants)
        Insert: never
        Update: never
        Relationships: []
      }
      routines: {
        Row: {
          id: string
          user_id: string
          name: string
          rotation_position: number | null
          created_at: string
        }
        Insert: { name: string; rotation_position?: number | null }
        Update: { name?: string; rotation_position?: number | null }
        Relationships: []
      }
      routine_exercises: {
        Row: {
          routine_id: string
          user_id: string
          exercise_id: string
          position: number
          target_sets: number
        }
        Insert: { routine_id: string; exercise_id: string; position: number; target_sets?: number }
        Update: never
        Relationships: [
          {
            foreignKeyName: 'routine_exercises_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
        ]
      }
      body_weight_log: {
        Row: { user_id: string; measured_on: string; body_weight_kg: number }
        Insert: { measured_on: string; body_weight_kg: number }
        Update: { body_weight_kg?: number }
        Relationships: []
      }
      exercise_favourites: {
        Row: { user_id: string; exercise_id: string; created_at: string }
        // user_id comes from the column default; written through set_exercise_favourite
        Insert: { exercise_id: string }
        Update: never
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
      crew_overview: {
        Args: { p_week_start: string }
        Returns: {
          user_id: string
          username: string
          display_name: string | null
          joined_on: string
          is_me: boolean
          shares: boolean | null
          week_counts: (number | null)[] | null
          week_goals: (number | null)[] | null
          week_sets: number | null
          week_lifted_kg: number | null
          week_prs: number | null
          last_workout_date: string | null
          prev_workout_date: string | null
          week_cardio_sec: (number | null)[] | null
        }[]
      }
      get_wrapped_stats: {
        Args: { p_year: number }
        Returns: Json
      }
      wrapped_crew_stats: {
        Args: { p_year: number }
        Returns: Json
      }
      crew_member: {
        Args: { p_username: string; p_week_start: string }
        Returns: Json
      }
      save_workout: {
        Args: { p_workout: Json }
        Returns: string
      }
      delete_own_exercise: {
        Args: { p_exercise_id: string }
        Returns: undefined
      }
      set_exercise_favourite: {
        Args: { p_exercise_id: string; p_favourite: boolean }
        Returns: undefined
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
          distance_m: number | null
          indoor: boolean | null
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
          cardio: CardioSummary[] | null
        }[]
      }
      workout_summaries_between: {
        Args: { p_from: string; p_to: string }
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
          created_at: string
          cardio: CardioSummary[] | null
        }[]
      }
      set_weekly_goal: {
        Args: { p_target: number | null; p_week_start: string }
        Returns: undefined
      }
      save_routines: {
        Args: { p_routines: Json; p_replace_split?: boolean }
        Returns: string[]
      }
      set_split_order: {
        Args: { p_routine_ids: string[] }
        Returns: undefined
      }
      save_body_weight: {
        Args: { p_kg: number; p_date: string; p_old_date?: string | null }
        Returns: undefined
      }
      delete_body_weight: {
        Args: { p_date: string }
        Returns: undefined
      }
      body_weight_at: {
        Args: { p_date: string }
        Returns: number | null
      }
      sync_current_body_weight: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      e1rm_kg: {
        Args: { p_weight: number | null; p_reps: number | null }
        Returns: number | null
      }
      exercise_progress: {
        Args: { p_exercise_id: string }
        Returns: {
          workout_id: string
          workout_date: string
          set_count: number
          top_weight_kg: number | null
          top_weight_reps: number | null
          best_e1rm_kg: number | null
          max_reps: number | null
          max_added_kg: number | null
          max_added_reps: number | null
          max_duration_sec: number | null
          volume_kg: number
          pr_weight: boolean
          pr_e1rm: boolean
          pr_reps: boolean
          pr_added: boolean
          pr_duration: boolean
          max_distance_m: number | null
          best_sec_per_km: number | null
          pr_distance: boolean
        }[]
      }
      exercise_records: {
        Args: Record<PropertyKey, never>
        Returns: {
          exercise_id: string
          session_count: number
          last_date: string
          best_weight_kg: number | null
          best_weight_reps: number | null
          best_e1rm_kg: number | null
          max_reps: number | null
          max_added_kg: number | null
          max_added_reps: number | null
          max_duration_sec: number | null
          max_distance_m: number | null
          best_sec_per_km: number | null
        }[]
      }
      training_days: {
        Args: { p_from: string }
        Returns: { workout_date: string; workout_count: number; set_count: number; volume_kg: number; cardio_sec: number }[]
      }
      muscle_group_sets: {
        Args: { p_from: string }
        Returns: { workout_date: string; muscle_group: string | null; set_count: number }[]
      }
      recent_records: {
        Args: { p_since: string }
        Returns: {
          exercise_id: string
          workout_id: string
          workout_date: string
          pr_type: string
          value: number
          reps: number | null
          previous: number | null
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
