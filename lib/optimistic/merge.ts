import type {
  OptimisticTransactionRecord,
  OutboxMutation,
} from "@/lib/optimistic/types";

/**
 * Hitung delta saldo per account_id dari semua mutasi transaksi yang masih antri di outbox.
 */
export function computePendingAccountBalanceDeltas(
  mutations: OutboxMutation[]
): Map<string, number> {
  const deltas = new Map<string, number>();

  const add = (accountId: string | null | undefined, delta: number) => {
    if (!accountId || delta === 0) return;
    deltas.set(accountId, (deltas.get(accountId) ?? 0) + delta);
  };

  const applyTxEffect = (
    tx: {
      type: "income" | "expense" | "transfer";
      account_id: string;
      to_account_id: string | null;
      amount: number;
    },
    sign: 1 | -1
  ) => {
    if (tx.type === "income") {
      add(tx.account_id, sign * tx.amount);
    } else if (tx.type === "expense") {
      add(tx.account_id, -sign * tx.amount);
    } else if (tx.type === "transfer") {
      add(tx.account_id, -sign * tx.amount);
      add(tx.to_account_id, sign * tx.amount);
    }
  };

  for (const m of mutations) {
    const p = m.payload;
    if (p.kind === "transaction:create") {
      applyTxEffect(p.data, 1);
    } else if (
      p.kind === "recurring:run_now" ||
      p.kind === "bill:pay" ||
      p.kind === "bill:pay_bulk"
    ) {
      applyTxEffect(p.transaction, 1);
    } else if (p.kind === "transaction:update") {
      if (p.previous) {
        applyTxEffect(p.previous, -1);
      }
      applyTxEffect(p.data, 1);
    } else if (p.kind === "transaction:delete" && p.snapshot) {
      applyTxEffect(p.snapshot, -1);
    }
  }

  return deltas;
}

/**
 * Ekstrak daftar transaksi pending (create, update, delete) dari outbox.
 */
export function extractPendingTransactionChanges(mutations: OutboxMutation[]) {
  const created = new Map<string, OptimisticTransactionRecord>();
  const updated = new Map<string, OptimisticTransactionRecord>();
  const deletedIds = new Set<string>();
  const pendingIds = new Set<string>();

  for (const m of mutations) {
    const p = m.payload;
    if (p.kind === "transaction:create") {
      deletedIds.delete(p.data.id);
      created.set(p.data.id, p.data);
      pendingIds.add(p.data.id);
    } else if (
      p.kind === "recurring:run_now" ||
      p.kind === "bill:pay" ||
      p.kind === "bill:pay_bulk"
    ) {
      deletedIds.delete(p.transaction.id);
      created.set(p.transaction.id, p.transaction);
      pendingIds.add(p.transaction.id);
    } else if (p.kind === "transaction:update") {
      if (created.has(p.data.id)) {
        created.set(p.data.id, p.data);
      } else {
        updated.set(p.data.id, p.data);
      }
      pendingIds.add(p.data.id);
    } else if (p.kind === "transaction:delete") {
      created.delete(p.id);
      updated.delete(p.id);
      deletedIds.add(p.id);
    } else if (p.kind === "transaction:bulk_delete") {
      for (const id of p.ids) {
        created.delete(id);
        updated.delete(id);
        deletedIds.add(id);
      }
    }
  }

  return {
    created: Array.from(created.values()),
    updated,
    deletedIds,
    pendingIds,
  };
}

/**
 * Hitung delta pengeluaran per category_id untuk suatu rentang tanggal [start, end).
 */
export function computePendingExpenseDeltasByCategory(
  mutations: OutboxMutation[],
  periodStart: string,
  periodEnd: string
): Map<string, number> {
  const deltas = new Map<string, number>();

  const inRange = (d: string) => d >= periodStart && d < periodEnd;
  const add = (catId: string | null | undefined, delta: number) => {
    if (!catId || delta === 0) return;
    deltas.set(catId, (deltas.get(catId) ?? 0) + delta);
  };

  for (const m of mutations) {
    const p = m.payload;
    if (p.kind === "transaction:create") {
      if (p.data.type === "expense" && inRange(p.data.transaction_date)) {
        add(p.data.category_id, p.data.amount);
      }
    } else if (
      p.kind === "recurring:run_now" ||
      p.kind === "bill:pay" ||
      p.kind === "bill:pay_bulk"
    ) {
      if (
        p.transaction.type === "expense" &&
        inRange(p.transaction.transaction_date)
      ) {
        add(p.transaction.category_id, p.transaction.amount);
      }
    } else if (p.kind === "transaction:update") {
      if (
        p.previous &&
        p.previous.type === "expense" &&
        inRange(p.previous.transaction_date)
      ) {
        add(p.previous.category_id, -p.previous.amount);
      }
      if (p.data.type === "expense" && inRange(p.data.transaction_date)) {
        add(p.data.category_id, p.data.amount);
      }
    } else if (p.kind === "transaction:delete" && p.snapshot) {
      if (
        p.snapshot.type === "expense" &&
        inRange(p.snapshot.transaction_date)
      ) {
        add(p.snapshot.category_id, -p.snapshot.amount);
      }
    }
  }

  return deltas;
}
