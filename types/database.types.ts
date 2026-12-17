export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          billing_day: number | null;
          color: string | null;
          created_at: string;
          credit_limit: number | null;
          currency: string;
          due_day: number | null;
          icon: string | null;
          id: string;
          initial_balance: number;
          is_archived: boolean;
          name: string;
          sort_order: number;
          type: Database["public"]["Enums"]["account_type"];
          updated_at: string;
          workspace_id: string;
        };
        Insert: {
          billing_day?: number | null;
          color?: string | null;
          created_at?: string;
          credit_limit?: number | null;
          currency?: string;
          due_day?: number | null;
          icon?: string | null;
          id?: string;
          initial_balance?: number;
          is_archived?: boolean;
          name: string;
          sort_order?: number;
          type?: Database["public"]["Enums"]["account_type"];
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          billing_day?: number | null;
          color?: string | null;
          created_at?: string;
          credit_limit?: number | null;
          currency?: string;
          due_day?: number | null;
          icon?: string | null;
          id?: string;
          initial_balance?: number;
          is_archived?: boolean;
          name?: string;
          sort_order?: number;
          type?: Database["public"]["Enums"]["account_type"];
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "accounts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      attachments: {
        Row: {
          created_at: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          transaction_id: string;
          uploaded_by: string;
          workspace_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          transaction_id: string;
          uploaded_by: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          transaction_id?: string;
          uploaded_by?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attachments_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attachments_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      bills: {
        Row: {
          account_id: string | null;
          amount: number;
          category_id: string | null;
          created_at: string;
          created_by: string;
          due_date: string;
          id: string;
          installment_number: number;
          installment_total: number;
          note: string | null;
          paid_at: string | null;
          paid_transaction_id: string | null;
          status: Database["public"]["Enums"]["bill_status"];
          title: string;
          transaction_id: string | null;
          updated_at: string;
          workspace_id: string;
        };
        Insert: {
          account_id?: string | null;
          amount: number;
          category_id?: string | null;
          created_at?: string;
          created_by: string;
          due_date: string;
          id?: string;
          installment_number?: number;
          installment_total?: number;
          note?: string | null;
          paid_at?: string | null;
          paid_transaction_id?: string | null;
          status?: Database["public"]["Enums"]["bill_status"];
          title: string;
          transaction_id?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string | null;
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          created_by?: string;
          due_date?: string;
          id?: string;
          installment_number?: number;
          installment_total?: number;
          note?: string | null;
          paid_at?: string | null;
          paid_transaction_id?: string | null;
          status?: Database["public"]["Enums"]["bill_status"];
          title?: string;
          transaction_id?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bills_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_paid_transaction_id_fkey";
            columns: ["paid_transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      budgets: {
        Row: {
          amount: number;
          category_id: string;
          created_at: string;
          id: string;
          period: string;
          workspace_id: string;
        };
        Insert: {
          amount: number;
          category_id: string;
          created_at?: string;
          id?: string;
          period: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          category_id?: string;
          created_at?: string;
          id?: string;
          period?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budgets_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          color: string | null;
          created_at: string;
          icon: string | null;
          id: string;
          is_archived: boolean;
          name: string;
          parent_id: string | null;
          type: Database["public"]["Enums"]["category_type"];
          workspace_id: string;
        };
        Insert: {
          color?: string | null;
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_archived?: boolean;
          name: string;
          parent_id?: string | null;
          type: Database["public"]["Enums"]["category_type"];
          workspace_id: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_archived?: boolean;
          name?: string;
          parent_id?: string | null;
          type?: Database["public"]["Enums"]["category_type"];
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "categories_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_contributions: {
        Row: {
          amount: number;
          contributed_on: string;
          created_by: string;
          goal_id: string;
          id: string;
          note: string | null;
          workspace_id: string;
        };
        Insert: {
          amount: number;
          contributed_on?: string;
          created_by: string;
          goal_id: string;
          id?: string;
          note?: string | null;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          contributed_on?: string;
          created_by?: string;
          goal_id?: string;
          id?: string;
          note?: string | null;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_contributions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_contributions_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_contributions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          created_at: string;
          id: string;
          is_completed: boolean;
          name: string;
          target_amount: number;
          target_date: string | null;
          workspace_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_completed?: boolean;
          name: string;
          target_amount: number;
          target_date?: string | null;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_completed?: boolean;
          name?: string;
          target_amount?: number;
          target_date?: string | null;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          default_currency: string;
          full_name: string | null;
          id: string;
          locale: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          default_currency?: string;
          full_name?: string | null;
          id: string;
          locale?: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_currency?: string;
          full_name?: string | null;
          id?: string;
          locale?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recurring_rules: {
        Row: {
          account_id: string;
          amount: number;
          category_id: string | null;
          created_at: string;
          created_by: string;
          end_date: string | null;
          frequency: Database["public"]["Enums"]["recurrence_freq"];
          id: string;
          interval_count: number;
          is_active: boolean;
          next_run_date: string;
          note: string | null;
          start_date: string;
          type: Database["public"]["Enums"]["transaction_type"];
          workspace_id: string;
        };
        Insert: {
          account_id: string;
          amount: number;
          category_id?: string | null;
          created_at?: string;
          created_by: string;
          end_date?: string | null;
          frequency: Database["public"]["Enums"]["recurrence_freq"];
          id?: string;
          interval_count?: number;
          is_active?: boolean;
          next_run_date: string;
          note?: string | null;
          start_date: string;
          type: Database["public"]["Enums"]["transaction_type"];
          workspace_id: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          created_by?: string;
          end_date?: string | null;
          frequency?: Database["public"]["Enums"]["recurrence_freq"];
          id?: string;
          interval_count?: number;
          is_active?: boolean;
          next_run_date?: string;
          note?: string | null;
          start_date?: string;
          type?: Database["public"]["Enums"]["transaction_type"];
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_rules_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurring_rules_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurring_rules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurring_rules_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      tags: {
        Row: {
          id: string;
          name: string;
          workspace_id: string;
        };
        Insert: {
          id?: string;
          name: string;
          workspace_id: string;
        };
        Update: {
          id?: string;
          name?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tags_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      transaction_tags: {
        Row: {
          tag_id: string;
          transaction_id: string;
        };
        Insert: {
          tag_id: string;
          transaction_id: string;
        };
        Update: {
          tag_id?: string;
          transaction_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transaction_tags_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transaction_tags_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      transactions: {
        Row: {
          account_id: string;
          amount: number;
          category_id: string | null;
          created_at: string;
          created_by: string;
          id: string;
          note: string | null;
          payee: string | null;
          recurring_rule_id: string | null;
          to_account_id: string | null;
          transaction_date: string;
          type: Database["public"]["Enums"]["transaction_type"];
          updated_at: string;
          workspace_id: string;
        };
        Insert: {
          account_id: string;
          amount: number;
          category_id?: string | null;
          created_at?: string;
          created_by: string;
          id?: string;
          note?: string | null;
          payee?: string | null;
          recurring_rule_id?: string | null;
          to_account_id?: string | null;
          transaction_date?: string;
          type: Database["public"]["Enums"]["transaction_type"];
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          created_by?: string;
          id?: string;
          note?: string | null;
          payee?: string | null;
          recurring_rule_id?: string | null;
          to_account_id?: string | null;
          transaction_date?: string;
          type?: Database["public"]["Enums"]["transaction_type"];
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_recurring_rule_id_fkey";
            columns: ["recurring_rule_id"];
            isOneToOne: false;
            referencedRelation: "recurring_rules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_to_account_id_fkey";
            columns: ["to_account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_members: {
        Row: {
          joined_at: string;
          role: Database["public"]["Enums"]["workspace_role"];
          user_id: string;
          workspace_id: string;
        };
        Insert: {
          joined_at?: string;
          role?: Database["public"]["Enums"]["workspace_role"];
          user_id: string;
          workspace_id: string;
        };
        Update: {
          joined_at?: string;
          role?: Database["public"]["Enums"]["workspace_role"];
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          created_at: string;
          id: string;
          is_personal: boolean;
          name: string;
          owner_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_personal?: boolean;
          name: string;
          owner_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_personal?: boolean;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      account_balances: {
        Row: {
          account_id: string | null;
          balance: number | null;
          currency: string | null;
          workspace_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "accounts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      has_workspace_role: {
        Args: {
          p_roles: Database["public"]["Enums"]["workspace_role"][];
          p_workspace_id: string;
        };
        Returns: boolean;
      };
      monthly_summary: {
        Args: {
          p_month: string;
          p_workspace_id: string;
        };
        Returns: {
          currency: string;
          expense: number;
          income: number;
          net: number;
        }[];
      };
    };
    Enums: {
      account_type:
        | "cash"
        | "bank"
        | "ewallet"
        | "credit_card"
        | "paylater"
        | "investment"
        | "other";
      bill_status: "unpaid" | "paid";
      category_type: "income" | "expense";
      recurrence_freq: "daily" | "weekly" | "monthly" | "yearly";
      transaction_type: "income" | "expense" | "transfer";
      workspace_role: "owner" | "editor" | "viewer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type PublicSchema = Database["public"];

export type Tables<
  T extends keyof (PublicSchema["Tables"] & PublicSchema["Views"]),
> = (PublicSchema["Tables"] & PublicSchema["Views"])[T] extends {
  Row: infer R;
}
  ? R
  : never;

export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T] extends { Insert: infer I } ? I : never;

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T] extends { Update: infer U } ? U : never;

export type Enums<T extends keyof PublicSchema["Enums"]> =
  PublicSchema["Enums"][T];
