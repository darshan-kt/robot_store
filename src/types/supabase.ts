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
            conversations: {
                Row: {
                    created_at: string
                    id: string
                    messages: Json
                    mode: string
                    robot_id: string | null
                    updated_at: string
                    user_id: string
                }
                Insert: {
                    created_at?: string
                    id?: string
                    messages?: Json
                    mode: string
                    robot_id?: string | null
                    updated_at?: string
                    user_id: string
                }
                Update: {
                    created_at?: string
                    id?: string
                    messages?: Json
                    mode?: string
                    robot_id?: string | null
                    updated_at?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "conversations_robot_id_fkey"
                        columns: ["robot_id"]
                        isOneToOne: false
                        referencedRelation: "robots"
                        referencedColumns: ["id"]
                    },
                ]
            }
            emergency_stops: {
                Row: {
                    created_at: string
                    id: string
                    is_active: boolean
                    reason: string | null
                    released_at: string | null
                    robot_id: string
                    triggered_at: string | null
                    triggered_by: string
                    user_id: string
                }
                Insert: {
                    created_at?: string
                    id?: string
                    is_active?: boolean
                    reason?: string | null
                    released_at?: string | null
                    robot_id: string
                    triggered_at?: string | null
                    triggered_by?: string
                    user_id: string
                }
                Update: {
                    created_at?: string
                    id?: string
                    is_active?: boolean
                    reason?: string | null
                    released_at?: string | null
                    robot_id?: string
                    triggered_at?: string | null
                    triggered_by?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "emergency_stops_robot_id_fkey"
                        columns: ["robot_id"]
                        isOneToOne: false
                        referencedRelation: "robots"
                        referencedColumns: ["id"]
                    },
                ]
            }
            maps: {
                Row: {
                    created_at: string
                    description: string | null
                    height: number | null
                    id: string
                    map_data: Json | null
                    name: string
                    resolution: number
                    source: string | null
                    status: string
                    thumbnail_url: string | null
                    updated_at: string
                    user_id: string
                    width: number | null
                }
                Insert: {
                    created_at?: string
                    description?: string | null
                    height?: number | null
                    id?: string
                    map_data?: Json | null
                    name: string
                    resolution?: number
                    source?: string | null
                    status?: string
                    thumbnail_url?: string | null
                    updated_at?: string
                    user_id: string
                    width?: number | null
                }
                Update: {
                    created_at?: string
                    description?: string | null
                    height?: number | null
                    id?: string
                    map_data?: Json | null
                    name?: string
                    resolution?: number
                    source?: string | null
                    status?: string
                    thumbnail_url?: string | null
                    updated_at?: string
                    user_id?: string
                    width?: number | null
                }
                Relationships: []
            }
            missions: {
                Row: {
                    created_at: string
                    id: string
                    map_id: string | null
                    name: string
                    status: string
                    updated_at: string
                    user_id: string
                    waypoints: Json
                }
                Insert: {
                    created_at?: string
                    id?: string
                    map_id?: string | null
                    name?: string
                    status?: string
                    updated_at?: string
                    user_id: string
                    waypoints?: Json
                }
                Update: {
                    created_at?: string
                    id?: string
                    map_id?: string | null
                    name?: string
                    status?: string
                    updated_at?: string
                    user_id?: string
                    waypoints?: Json
                }
                Relationships: [
                    {
                        foreignKeyName: "missions_map_id_fkey"
                        columns: ["map_id"]
                        isOneToOne: false
                        referencedRelation: "maps"
                        referencedColumns: ["id"]
                    },
                ]
            }
            profiles: {
                Row: {
                    avatar_url: string | null
                    created_at: string
                    email: string | null
                    full_name: string | null
                    id: string
                    role: string
                }
                Insert: {
                    avatar_url?: string | null
                    created_at?: string
                    email?: string | null
                    full_name?: string | null
                    id: string
                    role?: string
                }
                Update: {
                    avatar_url?: string | null
                    created_at?: string
                    email?: string | null
                    full_name?: string | null
                    id?: string
                    role?: string
                }
                Relationships: []
            }
            robot_sensors: {
                Row: {
                    created_at: string
                    frequency: string | null
                    id: string
                    model: string | null
                    name: string
                    robot_id: string
                    status: string
                    temperature: number | null
                }
                Insert: {
                    created_at?: string
                    frequency?: string | null
                    id?: string
                    model?: string | null
                    name: string
                    robot_id: string
                    status?: string
                    temperature?: number | null
                }
                Update: {
                    created_at?: string
                    frequency?: string | null
                    id?: string
                    model?: string | null
                    name?: string
                    robot_id?: string
                    status?: string
                    temperature?: number | null
                }
                Relationships: [
                    {
                        foreignKeyName: "robot_sensors_robot_id_fkey"
                        columns: ["robot_id"]
                        isOneToOne: false
                        referencedRelation: "robots"
                        referencedColumns: ["id"]
                    },
                ]
            }
            robots: {
                Row: {
                    battery_level: number
                    created_at: string
                    firmware_version: string
                    id: string
                    ip_address: string
                    last_mission: string
                    localization_method: string
                    max_speed: number
                    model: string
                    name: string
                    navigation_mode: string
                    obstacle_distance: number
                    path_planner: string
                    recovery_behavior: string
                    serial_number: string
                    status: string
                    updated_at: string
                    uptime_hours: number
                    user_id: string
                }
                Insert: {
                    battery_level?: number
                    created_at?: string
                    firmware_version?: string
                    id?: string
                    ip_address?: string
                    last_mission?: string
                    localization_method?: string
                    max_speed?: number
                    model?: string
                    name?: string
                    navigation_mode?: string
                    obstacle_distance?: number
                    path_planner?: string
                    recovery_behavior?: string
                    serial_number?: string
                    status?: string
                    updated_at?: string
                    uptime_hours?: number
                    user_id: string
                }
                Update: {
                    battery_level?: number
                    created_at?: string
                    firmware_version?: string
                    id?: string
                    ip_address?: string
                    last_mission?: string
                    localization_method?: string
                    max_speed?: number
                    model?: string
                    name?: string
                    navigation_mode?: string
                    obstacle_distance?: number
                    path_planner?: string
                    recovery_behavior?: string
                    serial_number?: string
                    status?: string
                    updated_at?: string
                    uptime_hours?: number
                    user_id?: string
                }
                Relationships: []
            }
            safety_zones: {
                Row: {
                    color: string
                    created_at: string
                    id: string
                    map_id: string
                    name: string
                    vertices: Json
                    zone_type: string
                }
                Insert: {
                    color?: string
                    created_at?: string
                    id?: string
                    map_id: string
                    name?: string
                    vertices: Json
                    zone_type?: string
                }
                Update: {
                    color?: string
                    created_at?: string
                    id?: string
                    map_id?: string
                    name?: string
                    vertices?: Json
                    zone_type?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "safety_zones_map_id_fkey"
                        columns: ["map_id"]
                        isOneToOne: false
                        referencedRelation: "maps"
                        referencedColumns: ["id"]
                    },
                ]
            }
            scheduled_routes: {
                Row: {
                    id: string
                    user_id: string
                    map_id: string
                    name: string
                    description: string | null
                    waypoints: Json
                    schedule_type: string
                    schedule_date: string | null
                    schedule_time: string
                    recurrence_days: Json | null
                    is_active: boolean
                    priority: number
                    estimated_duration: number | null
                    color: string
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    user_id: string
                    map_id: string
                    name: string
                    description?: string | null
                    waypoints?: Json
                    schedule_type?: string
                    schedule_date?: string | null
                    schedule_time: string
                    recurrence_days?: Json | null
                    is_active?: boolean
                    priority?: number
                    estimated_duration?: number | null
                    color?: string
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    user_id?: string
                    map_id?: string
                    name?: string
                    description?: string | null
                    waypoints?: Json
                    schedule_type?: string
                    schedule_date?: string | null
                    schedule_time?: string
                    recurrence_days?: Json | null
                    is_active?: boolean
                    priority?: number
                    estimated_duration?: number | null
                    color?: string
                    created_at?: string
                    updated_at?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "scheduled_routes_map_id_fkey"
                        columns: ["map_id"]
                        isOneToOne: false
                        referencedRelation: "maps"
                        referencedColumns: ["id"]
                    },
                ]
            }
            schedule_executions: {
                Row: {
                    id: string
                    scheduled_route_id: string
                    user_id: string
                    mission_id: string | null
                    scheduled_for: string
                    status: string
                    started_at: string | null
                    completed_at: string | null
                    duration_seconds: number | null
                    error_message: string | null
                    waypoints_completed: number
                    waypoints_total: number
                    trigger_source: string
                    created_at: string
                }
                Insert: {
                    id?: string
                    scheduled_route_id: string
                    user_id: string
                    mission_id?: string | null
                    scheduled_for: string
                    status?: string
                    started_at?: string | null
                    completed_at?: string | null
                    duration_seconds?: number | null
                    error_message?: string | null
                    waypoints_completed?: number
                    waypoints_total?: number
                    trigger_source?: string
                    created_at?: string
                }
                Update: {
                    id?: string
                    scheduled_route_id?: string
                    user_id?: string
                    mission_id?: string | null
                    scheduled_for?: string
                    status?: string
                    started_at?: string | null
                    completed_at?: string | null
                    duration_seconds?: number | null
                    error_message?: string | null
                    waypoints_completed?: number
                    waypoints_total?: number
                    trigger_source?: string
                    created_at?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "schedule_executions_scheduled_route_id_fkey"
                        columns: ["scheduled_route_id"]
                        isOneToOne: false
                        referencedRelation: "scheduled_routes"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "schedule_executions_mission_id_fkey"
                        columns: ["mission_id"]
                        isOneToOne: false
                        referencedRelation: "missions"
                        referencedColumns: ["id"]
                    }
                ]
            }
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            [_ in never]: never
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
    public: {
        Enums: {},
    },
} as const
