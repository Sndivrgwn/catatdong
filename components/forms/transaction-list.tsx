"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Trash2,
} from "lucide-react";
import { QuickAddButton } from "@/components/ui/quick-add-button";
import {
  bulkDeleteTransactions,
  deleteTransaction,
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const allSelected =
    items.length > 0 && selectedIds.length === items.length;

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

    for (const item of items) {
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
  }, [items]);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((item) => item.id));
    }
  }

  function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setError(null);
    startTransition(async () => {
      const res = await bulkDeleteTransactions(selectedIds);
      if (!res.ok) {
        setError(res.error ?? "Gagal menghapus transaksi.");
        return;
      }
      setSelectedIds([]);
    });
  }

  if (items.length === 0) {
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
      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border-2 border-[#121212] bg-white px-4 py-2.5 text-xs font-bold">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[#121212]">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
            className="h-4 w-4 accent-[#121212]"
          />
          Pilih semua ({items.length})
        </label>

        {selectedIds.length > 0 ? (
          <button
            type="button"
            disabled={isPending}
            onClick={handleBulkDelete}
            className="neo-btn neo-btn-danger px-3 py-1 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
            {isPending
              ? "Menghapus..."
              : `Hapus terpilih (${selectedIds.length})`}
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
                    -{formatCurrency(group.expenseSubtotal, group.currency, locale)}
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

                      <form action={deleteTransaction}>
                        <input type="hidden" name="id" value={tx.id} />
                        <button
                          type="submit"
                          aria-label="Hapus transaksi"
                          className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B] sm:h-8 sm:w-8"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
