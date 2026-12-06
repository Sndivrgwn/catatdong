"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Trash2,
} from "lucide-react";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { QuickAddButton } from "@/components/ui/quick-add-button";
import { useToast } from "@/components/ui/toast-provider";
import {
  bulkDeleteTransactions,
  deleteTransactionById,
} from "@/lib/actions/transactions";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";

export type TransactionListItem = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  transaction_date: string;
  payee: string | null;
  note: string | null;
  accountName: string;
  toAccountName: string | null;
  categoryName: string | null;
  currency: string;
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

export function TransactionList({
  items,
  locale = "id-ID",
}: {
  items: TransactionListItem[];
  locale?: string;
}) {
  const { toast } = useToast();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [pendingUndoIds, setPendingUndoIds] = useState<string[]>([]);
  const [, startTransition] = useTransition();

  const [optimisticItems, removeOptimisticIds] = useOptimistic(
    items,
    (currentItems, idsToRemove: string[]) => {
      const removeSet = new Set(idsToRemove);
      return currentItems.filter((item) => !removeSet.has(item.id));
    }
  );

  const visibleItems = useMemo(() => {
    if (pendingUndoIds.length === 0) return optimisticItems;
    const hiddenSet = new Set(pendingUndoIds);
    return optimisticItems.filter((item) => !hiddenSet.has(item.id));
  }, [optimisticItems, pendingUndoIds]);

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
    setPendingUndoIds((prev) =>
      prev.includes(tx.id) ? prev : [...prev, tx.id]
    );
    setSelectedIds((prev) => prev.filter((id) => id !== tx.id));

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
          setPendingUndoIds((prev) => prev.filter((id) => id !== tx.id));
        },
      },
      onCommit: () => {
        startTransition(async () => {
          removeOptimisticIds([tx.id]);
          const res = await deleteTransactionById(tx.id);
          setPendingUndoIds((prev) => prev.filter((id) => id !== tx.id));
          if (!res.ok) {
            toast({
              message: res.error ?? "Gagal menghapus transaksi.",
              variant: "error",
            });
          }
        });
      },
    });
  }

  function handleConfirmBulkDelete() {
    const idsToDelete = [...selectedIds];
    if (idsToDelete.length === 0) return;

    setConfirmBulkOpen(false);
    setSelectedIds([]);

    startTransition(async () => {
      removeOptimisticIds(idsToDelete);
      const res = await bulkDeleteTransactions(idsToDelete);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal menghapus transaksi terpilih.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `${idsToDelete.length} transaksi dihapus`,
        variant: "success",
      });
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
                          <p className="truncate text-sm font-bold text-[#121212]">
                            {tx.type === "transfer"
                              ? `${tx.accountName} → ${tx.toAccountName ?? "Akun"}`
                              : tx.payee ||
                                tx.categoryName ||
                                (tx.type === "income"
                                  ? "Pemasukan"
                                  : "Pengeluaran")}
                          </p>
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
