"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CloudUpload,
  Pencil,
  Trash2,
} from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { QuickAddButton } from "@/components/ui/quick-add-button";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { extractPendingTransactionChanges } from "@/lib/optimistic/merge";

export type TransactionListItem = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  transaction_date: string;
  payee: string | null;
  note: string | null;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  accountName: string;
  toAccountName: string | null;
  categoryName: string | null;
  currency: string;
};

type TransactionFilters = {
  type?: "all" | "income" | "expense" | "transfer";
  accountId?: string;
  categoryId?: string;
  query?: string;
};

function formatDateHeader(isoDate: string, locale: string): string {
  const today = getTodayIsoDate();
  if (isoDate === today) return "Hari Ini";

  const [ty, tm, td] = today.split("-").map(Number);
  const yesterdayDate = new Date(ty, tm - 1, td - 1);
  const yesterdayIso = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;
  if (isoDate === yesterdayIso) return "Kemarin";

  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

function matchesFilters(
  tx: TransactionListItem,
  filters?: TransactionFilters
): boolean {
  if (!filters) return true;
  if (filters.type && filters.type !== "all" && tx.type !== filters.type) {
    return false;
  }
  if (
    filters.accountId &&
    tx.account_id !== filters.accountId &&
    tx.to_account_id !== filters.accountId
  ) {
    return false;
  }
  if (filters.categoryId && tx.category_id !== filters.categoryId) {
    return false;
  }
  if (filters.query) {
    const q = filters.query.toLowerCase();
    const hay = `${tx.payee ?? ""} ${tx.note ?? ""}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function TransactionList({
  items,
  locale = "id-ID",
  filters,
}: {
  items: TransactionListItem[];
  locale?: string;
  filters?: TransactionFilters;
}) {
  const { toast } = useToast();
  const {
    mutations,
    enqueue,
    registerDeferredCommit,
    cancelDeferredCommit,
  } = useOptimisticStore();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [pendingUndoIds, setPendingUndoIds] = useState<string[]>([]);

  const { visibleItems, pendingIds } = useMemo(() => {
    const { created, updated, deletedIds, pendingIds } =
      extractPendingTransactionChanges(mutations);
    const hiddenSet = new Set(pendingUndoIds);

    const serverMap = new Map<string, TransactionListItem>();
    for (const item of items) {
      if (deletedIds.has(item.id) || hiddenSet.has(item.id)) continue;
      const patch = updated.get(item.id);
      if (patch) {
        serverMap.set(item.id, {
          id: patch.id,
          type: patch.type,
          amount: patch.amount,
          transaction_date: patch.transaction_date,
          payee: patch.payee,
          note: patch.note,
          account_id: patch.account_id,
          to_account_id: patch.to_account_id,
          category_id: patch.category_id,
          accountName: patch.accountName,
          toAccountName: patch.toAccountName,
          categoryName: patch.categoryName,
          currency: patch.currency,
        });
      } else {
        serverMap.set(item.id, item);
      }
    }

    const optimisticNew: TransactionListItem[] = [];
    for (const tx of created) {
      if (
        serverMap.has(tx.id) ||
        deletedIds.has(tx.id) ||
        hiddenSet.has(tx.id)
      ) {
        continue;
      }
      const mapped: TransactionListItem = {
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        transaction_date: tx.transaction_date,
        payee: tx.payee,
        note: tx.note,
        account_id: tx.account_id,
        to_account_id: tx.to_account_id,
        category_id: tx.category_id,
        accountName: tx.accountName,
        toAccountName: tx.toAccountName,
        categoryName: tx.categoryName,
        currency: tx.currency,
      };
      if (matchesFilters(mapped, filters)) {
        optimisticNew.push(mapped);
      }
    }

    const merged = [
      ...optimisticNew.reverse(),
      ...Array.from(serverMap.values()),
    ].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    return { visibleItems: merged, pendingIds };
  }, [items, mutations, pendingUndoIds, filters]);

  const allSelected =
    visibleItems.length > 0 && selectedIds.length === visibleItems.length;

  const groupedByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        items: TransactionListItem[];
        expenseSubtotal: number;
        currency: string;
      }
    >();

    for (const item of visibleItems) {
      const existing = map.get(item.transaction_date);
      if (existing) {
        existing.items.push(item);
        if (item.type === "expense") {
          existing.expenseSubtotal += item.amount;
        }
      } else {
        map.set(item.transaction_date, {
          date: item.transaction_date,
          items: [item],
          expenseSubtotal: item.type === "expense" ? item.amount : 0,
          currency: item.currency,
        });
      }
    }

    return Array.from(map.values());
  }, [visibleItems]);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleItems.map((item) => item.id));
    }
  }

  function handleSingleDelete(tx: TransactionListItem) {
    const deferredKey = `tx-delete:${tx.id}`;
    const deletePayload = {
      kind: "transaction:delete" as const,
      id: tx.id,
      snapshot: {
        type: tx.type,
        account_id: tx.account_id,
        to_account_id: tx.to_account_id,
        category_id: tx.category_id,
        amount: tx.amount,
        transaction_date: tx.transaction_date,
      },
    };

    setPendingUndoIds((prev) =>
      prev.includes(tx.id) ? prev : [...prev, tx.id]
    );
    setSelectedIds((prev) => prev.filter((id) => id !== tx.id));
    registerDeferredCommit(deferredKey, deletePayload);

    const label =
      tx.type === "transfer"
        ? `Transfer ${tx.accountName}`
        : tx.payee || tx.categoryName || "Transaksi";

    toast({
      message: `${label} dihapus`,
      variant: "default",
      duration: 4000,
      action: {
        label: "Urungkan",
        onClick: () => {
          cancelDeferredCommit(deferredKey);
          setPendingUndoIds((prev) => prev.filter((id) => id !== tx.id));
        },
      },
      onCommit: () => {
        cancelDeferredCommit(deferredKey);
        enqueue(deletePayload);
        setPendingUndoIds((prev) => prev.filter((id) => id !== tx.id));
      },
    });
  }

  function handleConfirmBulkDelete() {
    const idsToDelete = [...selectedIds];
    if (idsToDelete.length === 0) return;

    setConfirmBulkOpen(false);
    setSelectedIds([]);

    enqueue({
      kind: "transaction:bulk_delete",
      ids: idsToDelete,
    });

    toast({
      message: `${idsToDelete.length} transaksi dihapus`,
      variant: "success",
    });
  }

  if (visibleItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-[#121212] bg-white p-10 text-center">
        <p className="text-sm font-extrabold text-[#121212]">
          Tidak ada transaksi ditemukan
        </p>
        <p className="text-xs font-medium text-[#525252]">
          Ubah filter pencarian atau catat transaksi baru sekarang.
        </p>
        <QuickAddButton label="Catat Transaksi" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border-2 border-[#121212] bg-white px-4 py-2.5 text-xs font-bold">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[#121212]">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
            className="h-4 w-4 accent-[#121212]"
          />
          Pilih semua ({visibleItems.length})
        </label>

        {selectedIds.length > 0 ? (
          <button
            type="button"
            onClick={() => setConfirmBulkOpen(true)}
            className="neo-btn neo-btn-danger px-3 py-1 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
            Hapus terpilih ({selectedIds.length})
          </button>
        ) : null}
      </div>

      {/* Pengelompokan Harian */}
      <div className="space-y-4">
        {groupedByDate.map((group) => (
          <div key={group.date} className="neo-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#121212] bg-[#FAF9F6] px-4 py-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
                {formatDateHeader(group.date, locale)}
              </span>
              {group.expenseSubtotal > 0 ? (
                <span className="font-money text-xs font-bold text-[#525252]">
                  Keluar:{" "}
                  <strong className="text-[#121212]">
                    -
                    {formatCurrency(
                      group.expenseSubtotal,
                      group.currency,
                      locale
                    )}
                  </strong>
                </span>
              ) : null}
            </div>

            <ul className="divide-y-2 divide-[#121212]/15">
              {group.items.map((tx) => {
                const checked = selectedIds.includes(tx.id);
                const isSyncingRow = pendingIds.has(tx.id);
                const iconBg =
                  tx.type === "income"
                    ? "bg-[#4ADE80]"
                    : tx.type === "expense"
                      ? "bg-[#FF6B6B]"
                      : "bg-[#60A5FA]";

                const amountClass =
                  tx.type === "income"
                    ? "text-emerald-700"
                    : tx.type === "transfer"
                      ? "text-blue-700"
                      : "text-[#121212]";

                const prefix =
                  tx.type === "income" ? "+" : tx.type === "expense" ? "-" : "";

                return (
                  <li
                    key={tx.id}
                    className={`flex flex-col gap-2.5 px-3.5 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 ${
                      checked ? "bg-[#FFDE59]/25" : "bg-white"
                    }`}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-3 sm:flex-1">
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          aria-label="Pilih transaksi"
                          checked={checked}
                          onChange={() => toggleOne(tx.id)}
                          className="h-4 w-4 shrink-0 accent-[#121212]"
                        />

                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] ${iconBg}`}
                        >
                          {tx.type === "income" ? (
                            <ArrowDownLeft
                              className="h-5 w-5"
                              strokeWidth={2.5}
                            />
                          ) : tx.type === "expense" ? (
                            <ArrowUpRight
                              className="h-5 w-5"
                              strokeWidth={2.5}
                            />
                          ) : (
                            <ArrowLeftRight
                              className="h-5 w-5"
                              strokeWidth={2.5}
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[#121212]">
                              {tx.type === "transfer"
                                ? `${tx.accountName} → ${tx.toAccountName ?? "Akun"}`
                                : tx.payee ||
                                  tx.categoryName ||
                                  (tx.type === "income"
                                    ? "Pemasukan"
                                    : "Pengeluaran")}
                            </p>
                            {isSyncingRow ? (
                              <span
                                title="Sedang disinkronkan ke server"
                                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#121212] bg-[#FFDE59] px-1.5 py-0.5 text-[10px] font-extrabold text-[#121212]"
                              >
                                <CloudUpload
                                  className="h-2.5 w-2.5"
                                  strokeWidth={2.5}
                                />
                                Sync
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate text-xs font-medium text-[#525252]">
                            {tx.accountName}
                            {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                            {tx.note ? ` · ${tx.note}` : ""}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`font-money shrink-0 text-sm font-bold sm:hidden ${amountClass}`}
                      >
                        {prefix}
                        {formatCurrency(tx.amount, tx.currency, locale)}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2 pl-7 sm:pl-0">
                      <span
                        className={`font-money hidden text-sm font-bold sm:inline ${amountClass}`}
                      >
                        {prefix}
                        {formatCurrency(tx.amount, tx.currency, locale)}
                      </span>

                      <Link
                        href={`/transactions/${tx.id}`}
                        aria-label="Edit transaksi"
                        className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59] sm:h-8 sm:w-8"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </Link>

                      <button
                        type="button"
                        aria-label="Hapus transaksi"
                        onClick={() => handleSingleDelete(tx)}
                        className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B] active:translate-y-px sm:h-8 sm:w-8"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <ConfirmModal
        open={confirmBulkOpen}
        title={`Hapus ${selectedIds.length} transaksi?`}
        description="Transaksi terpilih akan dihapus permanen dan saldo akun akan otomatis disesuaikan."
        confirmLabel={`Hapus (${selectedIds.length})`}
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setConfirmBulkOpen(false)}
      />
    </div>
  );
}
