export type OptimisticTransactionRecord = {
  id: string;
  workspace_id: string;
  type: "income" | "expense" | "transfer";
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount: number;
  transaction_date: string;
  payee: string | null;
  note: string | null;
  // Display metadata for instant optimistic rendering
  accountName: string;
  toAccountName: string | null;
  categoryName: string | null;
  categoryColor?: string | null;
  currency: string;
};

export type OptimisticAccountRecord = {
  id: string;
  workspace_id: string;
  name: string;
  type:
    | "cash"
    | "bank"
    | "ewallet"
    | "credit_card"
    | "paylater"
    | "investment"
    | "other";
  currency: string;
  initial_balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
  is_archived: boolean;
};

export type OptimisticBillRecord = {
  id: string;
  workspace_id: string;
  account_id: string | null;
  transaction_id: string | null;
  category_id: string | null;
  title: string;
  amount: number;
  due_date: string;
  status: "unpaid" | "paid";
  installment_number: number;
  installment_total: number;
  note: string | null;
  paid_at: string | null;
  paid_transaction_id: string | null;
  // Display metadata for instant optimistic rendering
  accountName: string | null;
  accountType: string | null;
  categoryName: string | null;
  currency: string;
};

export type OptimisticCategoryRecord = {
  id: string;
  workspace_id: string;
  name: string;
  type: "income" | "expense";
  color: string | null;
  is_archived: boolean;
};

export type OptimisticBudgetRecord = {
  id: string;
  workspace_id: string;
  category_id: string;
  categoryName: string;
  categoryColor: string;
  period: string; // YYYY-MM-01
  amount: number;
};

export type OptimisticGoalRecord = {
  id: string;
  workspace_id: string;
  name: string;
  target_amount: number;
  target_date: string | null;
  is_completed: boolean;
};

export type OptimisticGoalContributionRecord = {
  id: string;
  workspace_id: string;
  goal_id: string;
  direction: "deposit" | "withdraw";
  amount: number; // positive amount
  signedAmount: number;
  contributed_on: string;
  note: string | null;
};

export type OptimisticRecurringRecord = {
  id: string;
  workspace_id: string;
  account_id: string;
  category_id: string | null;
  type: "income" | "expense";
  amount: number;
  note: string | null;
  frequency: "daily" | "weekly" | "monthly" | "yearly";
  interval_count: number;
  start_date: string;
  end_date: string | null;
  next_run_date: string;
  is_active: boolean;
  // Display metadata
  accountName: string;
  categoryName: string | null;
  currency: string;
};

export type MutationPayload =
  | {
      kind: "transaction:create";
      data: OptimisticTransactionRecord;
      bills?: OptimisticBillRecord[];
    }
  | {
      kind: "transaction:update";
      data: OptimisticTransactionRecord;
      previous?: {
        type: "income" | "expense" | "transfer";
        account_id: string;
        to_account_id: string | null;
        category_id: string | null;
        amount: number;
        transaction_date: string;
      };
    }
  | {
      kind: "transaction:delete";
      id: string;
      snapshot?: {
        type: "income" | "expense" | "transfer";
        account_id: string;
        to_account_id: string | null;
        category_id: string | null;
        amount: number;
        transaction_date: string;
      };
    }
  | { kind: "transaction:bulk_delete"; ids: string[] }
  | { kind: "account:create"; data: OptimisticAccountRecord }
  | { kind: "account:toggle_archive"; id: string; is_archived: boolean }
  | { kind: "category:create"; data: OptimisticCategoryRecord }
  | { kind: "category:toggle_archive"; id: string; is_archived: boolean }
  | { kind: "budget:upsert"; data: OptimisticBudgetRecord }
  | { kind: "budget:delete"; id: string }
  | { kind: "goal:create"; data: OptimisticGoalRecord }
  | { kind: "goal:toggle_completed"; id: string; is_completed: boolean }
  | { kind: "goal:delete"; id: string }
  | {
      kind: "goal:add_contribution";
      data: OptimisticGoalContributionRecord;
    }
  | { kind: "recurring:create"; data: OptimisticRecurringRecord }
  | { kind: "recurring:toggle_active"; id: string; is_active: boolean }
  | { kind: "recurring:delete"; id: string }
  | {
      kind: "recurring:run_now";
      ruleId: string;
      transactionId: string;
      nextRunDate: string;
      shouldDeactivate: boolean;
      transaction: OptimisticTransactionRecord;
    }
  | { kind: "bill:create"; data: OptimisticBillRecord }
  | {
      kind: "bill:pay";
      billId: string;
      fundingAccountId: string;
      paidDate: string;
      transaction: OptimisticTransactionRecord;
    }
  | {
      kind: "bill:pay_bulk";
      billIds: string[];
      fundingAccountId: string;
      targetAccountId: string;
      paidDate: string;
      transaction: OptimisticTransactionRecord;
    }
  | { kind: "bill:delete"; id: string };

export type OutboxItemStatus = "pending" | "syncing" | "failed";

export type OutboxMutation = {
  mutationId: string;
  workspaceId: string;
  createdAt: number;
  status: OutboxItemStatus;
  retries: number;
  lastError?: string;
  payload: MutationPayload;
};

export type SyncResultItem = {
  mutationId: string;
  ok: boolean;
  error?: string;
  fatal?: boolean;
};

export type SyncResponse = {
  results: SyncResultItem[];
};
