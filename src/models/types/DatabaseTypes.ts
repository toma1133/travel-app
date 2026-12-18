export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export type Database = {
    // Allows to automatically instantiate createClient with right options
    // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
    __InternalSupabase: {
        PostgrestVersion: "13.0.5";
    };
    public: {
        Tables: {
            accommodations: {
                Row: {
                    address: string | null;
                    check_in_date: string | null;
                    check_out_date: string | null;
                    created_at: string | null;
                    id: string;
                    name: string;
                    trip_id: string;
                    updated_at: string | null;
                    user_id: string;
                    link_id: string;
                };
                Insert: {
                    address?: string | null;
                    check_in_date?: string | null;
                    check_out_date?: string | null;
                    created_at?: string | null;
                    id?: string;
                    name: string;
                    trip_id: string;
                    updated_at?: string | null;
                    user_id: string;
                    link_id?: string;
                };
                Update: {
                    address?: string | null;
                    check_in_date?: string | null;
                    check_out_date?: string | null;
                    created_at?: string | null;
                    id?: string;
                    name?: string;
                    trip_id?: string;
                    updated_at?: string | null;
                    user_id?: string;
                    link_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "accommodations_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            budget_items: {
                Row: {
                    amount: number;
                    category: string;
                    created_at: string | null;
                    currency_code: string;
                    expense_date: string | null;
                    id: string;
                    payment_method_id: string;
                    title: string;
                    trip_id: string;
                    updated_at: string | null;
                    user_id: string;
                    split_with: string[] | null;
                    is_payer_included: boolean | null;
                    settled_with: string[] | null;
                    receipt_items: Json | null;
                    notes?: string | null;
                };
                Insert: {
                    amount: number;
                    category: string;
                    created_at?: string | null;
                    currency_code: string;
                    expense_date?: string | null;
                    id?: string;
                    payment_method_id: string;
                    title: string;
                    trip_id: string;
                    updated_at?: string | null;
                    user_id: string;
                    split_with?: string[] | null;
                    is_payer_included?: boolean | null;
                    settled_with?: string[] | null;
                    receipt_items?: Json | null;
                    notes?: string | null;
                };
                Update: {
                    amount?: number;
                    category?: string;
                    created_at?: string | null;
                    currency_code?: string;
                    expense_date?: string | null;
                    id?: string;
                    payment_method_id?: string;
                    title?: string;
                    trip_id?: string;
                    updated_at?: string | null;
                    user_id?: string;
                    split_with?: string[] | null;
                    is_payer_included?: boolean | null;
                    settled_with?: string[] | null;
                    receipt_items?: Json | null;
                    notes?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "budget_items_payment_method_id_fkey";
                        columns: ["payment_method_id"];
                        isOneToOne: false;
                        referencedRelation: "payment_methods";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "budget_items_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            car_rentals: {
                Row: {
                    company: string | null;
                    created_at: string | null;
                    dropoff_datetime: string | null;
                    dropoff_loc: string | null;
                    id: string;
                    insurance_plan: string | null;
                    model: string | null;
                    pickup_datetime: string | null;
                    pickup_loc: string | null;
                    trip_id: string | null;
                    updated_at: string | null;
                    user_id: string;
                };
                Insert: {
                    company?: string | null;
                    created_at?: string | null;
                    dropoff_datetime?: string | null;
                    dropoff_loc?: string | null;
                    id?: string;
                    insurance_plan?: string | null;
                    model?: string | null;
                    pickup_datetime?: string | null;
                    pickup_loc?: string | null;
                    trip_id?: string | null;
                    updated_at?: string | null;
                    user_id: string;
                };
                Update: {
                    company?: string | null;
                    created_at?: string | null;
                    dropoff_datetime?: string | null;
                    dropoff_loc?: string | null;
                    id?: string;
                    insurance_plan?: string | null;
                    model?: string | null;
                    pickup_datetime?: string | null;
                    pickup_loc?: string | null;
                    trip_id?: string | null;
                    updated_at?: string | null;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "car_rentals_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            checklist_items: {
                Row: {
                    id: string;
                    trip_id: string;
                    user_id: string;
                    scope: string;
                    group_id: string | null;
                    group_name: string | null;
                    member_ids: string[];
                    category: string;
                    title: string;
                    is_completed: boolean;
                    assignee: string | null;
                    sort_order: number;
                    created_at: string | null;
                    updated_at: string | null;
                };
                Insert: {
                    id?: string;
                    trip_id: string;
                    user_id?: string;
                    scope?: string;
                    group_id?: string | null;
                    group_name?: string | null;
                    member_ids?: string[];
                    category?: string;
                    title: string;
                    is_completed?: boolean;
                    assignee?: string | null;
                    sort_order?: number;
                    created_at?: string | null;
                    updated_at?: string | null;
                };
                Update: {
                    id?: string;
                    trip_id?: string;
                    user_id?: string;
                    scope?: string;
                    group_id?: string | null;
                    group_name?: string | null;
                    member_ids?: string[];
                    category?: string;
                    title?: string;
                    is_completed?: boolean;
                    assignee?: string | null;
                    sort_order?: number;
                    created_at?: string | null;
                    updated_at?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "checklist_items_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            flights: {
                Row: {
                    is_utc?: boolean;
                    arrival_date?: string | null;
                    departure_time_zone?: string | null;
                    arrival_time_zone?: string | null;
                    departure_at_utc?: string | null;
                    arrival_at_utc?: string | null;
                    arrival_loc: string | null;
                    arrival_time: string | null;
                    code: string | null;
                    created_at: string | null;
                    departure_loc: string | null;
                    departure_time: string | null;
                    flight_date: string | null;
                    id: string;
                    passengers: string[] | null;
                    trip_id: string;
                    type: string | null;
                    updated_at: string | null;
                    user_id: string;
                };
                Insert: {
                    is_utc?: boolean;
                    arrival_date?: string | null;
                    departure_time_zone?: string | null;
                    arrival_time_zone?: string | null;
                    departure_at_utc?: string | null;
                    arrival_at_utc?: string | null;
                    arrival_loc?: string | null;
                    arrival_time?: string | null;
                    code?: string | null;
                    created_at?: string | null;
                    departure_loc?: string | null;
                    departure_time?: string | null;
                    flight_date?: string | null;
                    id?: string;
                    passengers?: string[] | null;
                    trip_id: string;
                    type?: string | null;
                    updated_at?: string | null;
                    user_id: string;
                };
                Update: {
                    is_utc?: boolean;
                    arrival_date?: string | null;
                    departure_time_zone?: string | null;
                    arrival_time_zone?: string | null;
                    departure_at_utc?: string | null;
                    arrival_at_utc?: string | null;
                    arrival_loc?: string | null;
                    arrival_time?: string | null;
                    code?: string | null;
                    created_at?: string | null;
                    departure_loc?: string | null;
                    departure_time?: string | null;
                    flight_date?: string | null;
                    id?: string;
                    passengers?: string[] | null;
                    trip_id?: string;
                    type?: string | null;
                    updated_at?: string | null;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "flights_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            itinerary_days: {
                Row: {
                    is_utc?: boolean;
                    time_zone?: string | null;
                    date_utc?: string | null;
                    activities: Json | null;
                    created_at: string | null;
                    date: string;
                    day_number: number;
                    id: string;
                    title: string | null;
                    trip_id: string;
                    updated_at: string | null;
                    user_id: string;
                    weekday: string | null;
                };
                Insert: {
                    is_utc?: boolean;
                    time_zone?: string | null;
                    date_utc?: string | null;
                    activities?: Json | null;
                    created_at?: string | null;
                    date: string;
                    day_number: number;
                    id?: string;
                    title?: string | null;
                    trip_id: string;
                    updated_at?: string | null;
                    user_id: string;
                    weekday?: string | null;
                };
                Update: {
                    is_utc?: boolean;
                    time_zone?: string | null;
                    date_utc?: string | null;
                    activities?: Json | null;
                    created_at?: string | null;
                    date?: string;
                    day_number?: number;
                    id?: string;
                    title?: string | null;
                    trip_id?: string;
                    updated_at?: string | null;
                    user_id?: string;
                    weekday?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "itinerary_days_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            payment_methods: {
                Row: {
                    created_at: string | null;
                    credit_limit: number | null;
                    currency_code: string | null;
                    id: string;
                    name: string;
                    order: number | null;
                    trip_id: string;
                    type: string;
                    updated_at: string | null;
                    user_id: string;
                };
                Insert: {
                    created_at?: string | null;
                    credit_limit?: number | null;
                    currency_code?: string | null;
                    id?: string;
                    name: string;
                    order?: number | null;
                    trip_id: string;
                    type: string;
                    updated_at?: string | null;
                    user_id: string;
                };
                Update: {
                    created_at?: string | null;
                    credit_limit?: number | null;
                    currency_code?: string | null;
                    id?: string;
                    name?: string;
                    order?: number | null;
                    trip_id?: string;
                    type?: string;
                    updated_at?: string | null;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "payment_methods_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            places: {
                Row: {
                    created_at: string | null;
                    description: string | null;
                    eng_name: string | null;
                    id: string;
                    image_url: string | null;
                    info: Json | null;
                    name: string;
                    tags: string[] | null;
                    tips: string | null;
                    trip_id: string;
                    type: string;
                    updated_at: string | null;
                    user_id: string;
                    lat: number | null;
                    lng: number | null;
                    map_url: string | null;
                };
                Insert: {
                    created_at?: string | null;
                    description?: string | null;
                    eng_name?: string | null;
                    id?: string;
                    image_url?: string | null;
                    info?: Json | null;
                    name: string;
                    tags?: string[] | null;
                    tips?: string | null;
                    trip_id: string;
                    type: string;
                    updated_at?: string | null;
                    user_id?: string;
                    lat?: number | null;
                    lng?: number | null;
                    map_url?: string | null;
                };
                Update: {
                    created_at?: string | null;
                    description?: string | null;
                    eng_name?: string | null;
                    id?: string;
                    image_url?: string | null;
                    info?: Json | null;
                    name?: string;
                    tags?: string[] | null;
                    tips?: string | null;
                    trip_id?: string;
                    type?: string;
                    updated_at?: string | null;
                    user_id?: string;
                    lat?: number | null;
                    lng?: number | null;
                    map_url?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "places_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            shopping_items: {
                Row: {
                    category: string | null;
                    created_at: string | null;
                    currency: string | null;
                    id: string;
                    image_url: string | null;
                    is_completed: boolean;
                    local_name: string | null;
                    name: string;
                    note: string | null;
                    place_id: string | null;
                    priority: number | null;
                    recipients: string[] | null;
                    records: Json | null;
                    store: string | null;
                    target_specs: string | null;
                    tax_free_threshold: number | null;
                    trip_id: string;
                    updated_at: string | null;
                    user_id: string;
                };
                Insert: {
                    category?: string | null;
                    created_at?: string | null;
                    currency?: string | null;
                    id?: string;
                    image_url?: string | null;
                    is_completed?: boolean;
                    local_name?: string | null;
                    name: string;
                    note?: string | null;
                    place_id?: string | null;
                    priority?: number | null;
                    recipients?: string[] | null;
                    records?: Json | null;
                    store?: string | null;
                    target_specs?: string | null;
                    tax_free_threshold?: number | null;
                    trip_id: string;
                    updated_at?: string | null;
                    user_id: string;
                };
                Update: {
                    category?: string | null;
                    created_at?: string | null;
                    currency?: string | null;
                    id?: string;
                    image_url?: string | null;
                    is_completed?: boolean;
                    local_name?: string | null;
                    name?: string;
                    note?: string | null;
                    place_id?: string | null;
                    priority?: number | null;
                    recipients?: string[] | null;
                    records?: Json | null;
                    store?: string | null;
                    target_specs?: string | null;
                    tax_free_threshold?: number | null;
                    trip_id?: string;
                    updated_at?: string | null;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "shopping_items_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "shopping_items_place_id_fkey";
                        columns: ["place_id"];
                        isOneToOne: false;
                        referencedRelation: "places";
                        referencedColumns: ["id"];
                    }
                ];
            };
            profiles: {
                Row: {
                    created_at: string | null;
                    email: string;
                    id: string;
                    username: string | null;
                };
                Insert: {
                    created_at?: string | null;
                    email: string;
                    id: string;
                    username?: string | null;
                };
                Update: {
                    created_at?: string | null;
                    email?: string;
                    id?: string;
                    username?: string | null;
                };
                Relationships: [];
            };
            trip_members: {
                Row: {
                    id: string;
                    joined_at: string;
                    trip_id: string;
                    user_id: string;
                };
                Insert: {
                    id?: string;
                    joined_at?: string;
                    trip_id: string;
                    user_id: string;
                };
                Update: {
                    id?: string;
                    joined_at?: string;
                    trip_id?: string;
                    user_id?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "trip_members_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
            trips: {
                Row: {
                    cover_image: string | null;
                    created_at: string | null;
                    description: string | null;
                    end_date: string | null;
                    id: string;
                    settings_config: Json | null;
                    start_date: string | null;
                    subtitle: string | null;
                    theme_config: Json | null;
                    title: string;
                    updated_at: string | null;
                    user_id: string;
                };
                Insert: {
                    cover_image?: string | null;
                    created_at?: string | null;
                    description?: string | null;
                    end_date?: string | null;
                    id?: string;
                    settings_config?: Json | null;
                    start_date?: string | null;
                    subtitle?: string | null;
                    theme_config?: Json | null;
                    title: string;
                    updated_at?: string | null;
                    user_id: string;
                };
                Update: {
                    cover_image?: string | null;
                    created_at?: string | null;
                    description?: string | null;
                    end_date?: string | null;
                    id?: string;
                    settings_config?: Json | null;
                    start_date?: string | null;
                    subtitle?: string | null;
                    theme_config?: Json | null;
                    title?: string;
                    updated_at?: string | null;
                    user_id?: string;
                };
                Relationships: [];
            };
            trip_invitations: {
                Row: {
                    created_at: string | null;
                    id: string;
                    invitee_email: string;
                    inviter_id: string;
                    status: string;
                    trip_id: string;
                    trip_title: string | null;
                };
                Insert: {
                    created_at?: string | null;
                    id?: string;
                    invitee_email: string;
                    inviter_id: string;
                    status?: string;
                    trip_id: string;
                    trip_title?: string | null;
                };
                Update: {
                    created_at?: string | null;
                    id?: string;
                    invitee_email?: string;
                    inviter_id?: string;
                    status?: string;
                    trip_id?: string;
                    trip_title?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "trip_invitations_inviter_id_fkey";
                        columns: ["inviter_id"];
                        isOneToOne: false;
                        referencedRelation: "profiles";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "trip_invitations_trip_id_fkey";
                        columns: ["trip_id"];
                        isOneToOne: false;
                        referencedRelation: "trips";
                        referencedColumns: ["id"];
                    }
                ];
            };
        };
        Views: {
            [_ in never]: never;
        };
        Functions: {
            [_ in never]: never;
        };
        Enums: {
            [_ in never]: never;
        };
        CompositeTypes: {
            [_ in never]: never;
        };
    };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
    keyof Database,
    "public"
>];

export type Tables<
    DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
            Row: infer R;
        }
    ? R
    : never
    : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
            Row: infer R;
        }
    ? R
    : never
    : never;

export type TablesInsert<
    DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
        Insert: infer I;
    }
    ? I
    : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
    }
    ? I
    : never
    : never;

export type TablesUpdate<
    DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
        Update: infer U;
    }
    ? U
    : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
    }
    ? U
    : never
    : never;

export type Enums<
    DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
    EnumName extends DefaultSchemaEnumNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
    : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
    PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
    CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals;
    }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
}
    ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
    : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
    public: {
        Enums: {},
    },
} as const;
