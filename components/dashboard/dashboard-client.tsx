"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CloudUpload,
  ReceiptText,
} from "lucide-react";
import {
  MonthlyTrendChart,
  type MonthlyTrendPoint,
} from "@/components/charts/monthly-trend-chart";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { InfographicExportButton } from "@/components/reports/infographic-export-modal";
import { QuickAddButton } from "@/components/ui/quick-add-button";
import { getDaysUntil } from "@/lib/bills";
import type { InfographicStatsData } from "@/lib/infographic-renderer";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import {
  computePendingAccountBalanceDeltas,
  extractPendingTransactionChanges,
} from "@/lib/optimistic/merge";

export type DashboardAccountPill = {
  id: string;
  name: string;
  currency: string;
  balance: number;
};

export type DashboardRecentTx = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  transaction_date: string;
  payee: string | null;
  note: string | null;
  accountName: string;
  categoryName: string | null;
  currency: string;
};

export type DashboardTopCategory = {
  id: string;
  name: string;
  color: string;
  total: number;
};

export type DashboardUnpaidBill = {
  id: string;
  title: string;
  amount: number;
  due_date: string;
};

export function DashboardClient({
  displayName,
  workspaceName,
  locale,
  defaultCurrency,
  currentMonthKey,
  initialAccounts,
  initialPrimaryBalance,
  initialSummary,
  initialBuckets,
  initialTopCategories,
  initialRecentTx,
  initialUnpaidBills = [],
}: {
  displayName: string;
  workspaceName: string;
  locale: string;
  defaultCurrency: string;
  currentMonthKey: string;
  initialAccounts: DashboardAccountPill[];
  initialPrimaryBalance: number;
  initialSummary: {
    currency: string;
    income: number;
    expense: number;
    net: number;
  };
  initialBuckets: MonthlyTrendPoint[];
  initialTopCategories: DashboardTopCategory[];
  initialRecentTx: DashboardRecentTx[];
  initialUnpaidBills?: DashboardUnpaidBill[];
}) {
  const { mutations } = useOptimisticStore();

  const {
    accounts,
    primaryBalance,
    summary,
    buckets,
    topCategories,
    recentTx,
    pendingTxIds,
  } = useMemo(() => {
    const balanceDeltas = computePendingAccountBalanceDeltas(mutations);
    const { created, updated, deletedIds, pendingIds } =
      extractPendingTransactionChanges(mutations);

    // 1. Accounts & balances
    const accMap = new Map(
      initialAccounts.map((a) => [
        a.id,
        { ...a, balance: a.balance + (balanceDeltas.get(a.id) ?? 0) },
      ])
    );

    let extraPrimaryBalance = 0;
    for (const [accId, delta] of balanceDeltas.entries()) {
      const acc = accMap.get(accId);
      if (acc && acc.currency === defaultCurrency) {
        extraPrimaryBalance += delta;
      }
    }

    for (const m of mutations) {
      if (m.payload.kind === "account:create" && !m.payload.data.is_archived) {
        const d = m.payload.data;
        if (!accMap.has(d.id)) {
          const bal = d.initial_balance + (balanceDeltas.get(d.id) ?? 0);
          accMap.set(d.id, {
            id: d.id,
            name: d.name,
            currency: d.currency,
            balance: bal,
          });
          if (d.currency === defaultCurrency) {
            extraPrimaryBalance += bal;
          }
        }
      } else if (m.payload.kind === "account:toggle_archive") {
        if (m.payload.is_archived) {
          const removed = accMap.get(m.payload.id);
          if (removed && removed.currency === defaultCurrency) {
            extraPrimaryBalance -= removed.balance;
          }
          accMap.delete(m.payload.id);
        }
      }
    }

    // 2. Buckets + Monthly summary + Top categories
    const nextBuckets = initialBuckets.map((b) => ({ ...b }));
    const bucketMap = new Map(nextBuckets.map((b) => [b.monthKey, b]));
    let income = initialSummary.income;
    let expense = initialSummary.expense;

    const catMap = new Map(
      initialTopCategories.map((c) => [c.id, { ...c }])
    );

    const applyStatsDelta = (
      tx: {
        type: "income" | "expense" | "transfer";
        amount: number;
        transaction_date: string;
        category_id: string | null;
        categoryName?: string | null;
        categoryColor?: string | null;
      },
      sign: 1 | -1
    ) => {
      if (tx.type === "transfer") return;
      const ym = tx.transaction_date.slice(0, 7);
      const delta = sign * tx.amount;
      const bucket = bucketMap.get(ym);
      if (bucket) {
        if (tx.type === "income") bucket.income = Math.max(0, bucket.income + delta);
        if (tx.type === "expense") bucket.expense = Math.max(0, bucket.expense + delta);
      }
      if (ym === currentMonthKey) {
        if (tx.type === "income") income = Math.max(0, income + delta);
        if (tx.type === "expense") {
          expense = Math.max(0, expense + delta);
          const catKey = tx.category_id ?? "__uncategorized__";
          const existing = catMap.get(catKey);
          if (existing) {
            existing.total = Math.max(0, existing.total + delta);
          } else if (delta > 0) {
            catMap.set(catKey, {
              id: catKey,
              name: tx.categoryName ?? "Tanpa kategori",
              color: tx.categoryColor ?? "#FB923C",
              total: delta,
            });
          }
        }
      }
    };

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "transaction:create") {
        applyStatsDelta(p.data, 1);
      } else if (p.kind === "recurring:run_now") {
        applyStatsDelta(p.transaction, 1);
      } else if (p.kind === "transaction:update") {
        if (p.previous) applyStatsDelta(p.previous, -1);
        applyStatsDelta(p.data, 1);
      } else if (p.kind === "transaction:delete" && p.snapshot) {
        applyStatsDelta(p.snapshot, -1);
      }
    }

    const totalMonthExpense = Array.from(catMap.values()).reduce(
      (sum, c) => sum + c.total,
      0
    );
    const nextTopCategories = Array.from(catMap.values())
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((c) => ({
        ...c,
        pct: totalMonthExpense > 0 ? (c.total / totalMonthExpense) * 100 : 0,
      }));

    // 3. Recent transactions
    const recentMap = new Map<string, DashboardRecentTx>();
    for (const tx of initialRecentTx) {
      if (deletedIds.has(tx.id)) continue;
      const patch = updated.get(tx.id);
      if (patch) {
        recentMap.set(tx.id, {
          id: patch.id,
          type: patch.type,
          amount: patch.amount,
          transaction_date: patch.transaction_date,
          payee: patch.payee,
          note: patch.note,
          accountName: patch.accountName,
          categoryName: patch.categoryName,
          currency: patch.currency,
        });
      } else {
        recentMap.set(tx.id, tx);
      }
    }
    const createdRecent: DashboardRecentTx[] = [];
    for (const tx of created) {
      if (recentMap.has(tx.id) || deletedIds.has(tx.id)) continue;
      createdRecent.push({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        transaction_date: tx.transaction_date,
        payee: tx.payee,
        note: tx.note,
        accountName: tx.accountName,
        categoryName: tx.categoryName,
        currency: tx.currency,
      });
    }
    const nextRecent = [
      ...createdRecent.reverse(),
      ...Array.from(recentMap.values()),
    ]
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      .slice(0, 5);

    return {
      accounts: Array.from(accMap.values()),
      primaryBalance: initialPrimaryBalance + extraPrimaryBalance,
      summary: {
        currency: initialSummary.currency,
        income,
        expense,
        net: income - expense,
      },
      buckets: nextBuckets,
      topCategories: nextTopCategories,
      recentTx: nextRecent,
      pendingTxIds: pendingIds,
    };
  }, [
    mutations,
    initialAccounts,
    initialPrimaryBalance,
    initialSummary,
    initialBuckets,
    initialTopCategories,
    initialRecentTx,
    defaultCurrency,
    currentMonthKey,
  ]);

  const infographicStats = useMemo<InfographicStatsData>(() => {
    const [y, m] = currentMonthKey.split("-").map(Number);
    const periodLabel = new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    }).format(new Date(y, m - 1, 1));
    const prevDate = new Date(y, m - 2, 1);
    const prevPeriodLabel = new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
    }).format(prevDate);
    const prevBucket = buckets.length >= 2 ? buckets[buckets.length - 2] : null;
    const prevIncome = prevBucket?.income ?? 0;
    const prevExpense = prevBucket?.expense ?? 0;
    const prevNet = prevIncome - prevExpense;
    const savingsRate =
      summary.income > 0 ? Math.round((summary.net / summary.income) * 100) : 0;

    const delta = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? "+100%" : null;
      const pct = Math.round(((curr - prev) / Math.abs(prev)) * 100);
      return pct >= 0 ? `+${pct}%` : `${pct}%`;
    };

    return {
      workspaceName,
      periodLabel,
      prevPeriodLabel,
      view: "monthly",
      currency: summary.currency,
      locale,
      currentIncome: summary.income,
      currentExpense: summary.expense,
      currentNet: summary.net,
      prevIncome,
      prevExpense,
      prevNet,
      savingsRate,
      incomeDelta: delta(summary.income, prevIncome),
      expenseDelta: delta(summary.expense, prevExpense),
      netDelta: delta(summary.net, prevNet),
      chartTitle: `Tren 6 Bulan hingga ${periodLabel}`,
      chartBuckets: buckets.map((b) => ({
        key: b.monthKey,
        label: b.label,
        income: b.income,
        expense: b.expense,
      })),
      expenseRows: topCategories,
      incomeRows: [],
    };
  }, [workspaceName, currentMonthKey, locale, summary, buckets, topCategories]);

  const billsSummary = useMemo(() => {
    const today = getTodayIsoDate();
    const map = new Map<string, DashboardUnpaidBill>(
      initialUnpaidBills.map((b) => [b.id, { ...b }])
    );

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "transaction:create" && p.bills?.length) {
        for (const b of p.bills) {
          if (!map.has(b.id)) {
            map.set(b.id, {
              id: b.id,
              title: b.title,
              amount: b.amount,
              due_date: b.due_date,
            });
          }
        }
      } else if (p.kind === "bill:create") {
        if (!map.has(p.data.id)) {
          map.set(p.data.id, {
            id: p.data.id,
            title: p.data.title,
            amount: p.data.amount,
            due_date: p.data.due_date,
          });
        }
      } else if (p.kind === "bill:pay") {
        map.delete(p.billId);
      } else if (p.kind === "bill:pay_bulk") {
        for (const id of p.billIds) map.delete(id);
      } else if (p.kind === "bill:delete") {
        map.delete(p.id);
      }
    }

    const list = Array.from(map.values()).sort((a, b) =>
      a.due_date.localeCompare(b.due_date)
    );
    const total = list.reduce((sum, b) => sum + b.amount, 0);
    const overdueCount = list.filter(
      (b) => getDaysUntil(b.due_date, today) < 0
    ).length;
    const nearest = list[0] ?? null;

    return { count: list.length, total, overdueCount, nearest };
  }, [initialUnpaidBills, mutations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#121212]">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Halo, {displayName} · {workspaceName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InfographicExportButton
            stats={infographicStats}
            label="Infografis PNG"
          />
          <QuickAddButton label="Catat Transaksi" />
        </div>
      </div>

      {/* Ringkasan Tagihan Belum Lunas */}
      {billsSummary.count > 0 ? (
        <Link
          href="/bills"
          className={`neo-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-transform hover:-translate-y-0.5 ${
            billsSummary.overdueCount > 0 ? "bg-[#FF6B6B]" : "bg-[#FFDE59]/60"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] bg-white">
              <ReceiptText className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
                Tagihan Belum Lunas ({billsSummary.count})
                {billsSummary.overdueCount > 0
                  ? ` · ${billsSummary.overdueCount} Terlambat!`
                  : ""}
              </p>
              <p className="text-xs font-bold text-[#121212]/80">
                {billsSummary.nearest
                  ? `Terdekat: ${billsSummary.nearest.title} (${billsSummary.nearest.due_date})`
                  : "Klik untuk kelola dan lunasi tagihan"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-money text-lg font-extrabold text-[#121212]">
              {formatCurrency(billsSummary.total, defaultCurrency, locale)}
            </span>
            <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
          </div>
        </Link>
      ) : null}

      {/* Bento Row 1: Total Saldo Bersih + Pemasukan + Pengeluaran */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="neo-card flex flex-col justify-between p-5 lg:col-span-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
              Total Saldo Bersih ({defaultCurrency})
            </p>
            <p className="font-money mt-2 text-3xl font-bold tracking-tight text-[#121212] sm:text-4xl">
              {formatCurrency(primaryBalance, defaultCurrency, locale)}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {accounts.slice(0, 4).map((acc) => (
              <Link
                key={acc.id}
                href="/accounts"
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#121212] bg-[#FAF9F6] px-3 py-1 text-xs font-bold hover:bg-[#FFDE59]"
              >
                <span>{acc.name}</span>
                <span className="font-money text-[#525252]">
                  {formatCurrency(acc.balance, acc.currency, locale)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="neo-card flex flex-col justify-between bg-[#4ADE80] p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
              Pemasukan
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-white">
              <ArrowDownLeft className="h-4 w-4" strokeWidth={2.5} />
            </span>
          </div>
          <p className="font-money mt-4 text-2xl font-bold text-[#121212]">
            +{formatCurrency(summary.income, summary.currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/80">Bulan ini</p>
        </div>

        <div className="neo-card flex flex-col justify-between bg-[#FF6B6B] p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
              Pengeluaran
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-white">
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
            </span>
          </div>
          <p className="font-money mt-4 text-2xl font-bold text-[#121212]">
            -{formatCurrency(summary.expense, summary.currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/80">Bulan ini</p>
        </div>
      </section>

      {/* Bento Row 2: 6-Month Bar Chart + Top Pengeluaran */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MonthlyTrendChart
            data={buckets}
            currency={summary.currency}
            locale={locale}
          />
        </div>

        <div className="neo-card p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#121212]">
              Top Pengeluaran
            </h2>
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1 text-xs font-extrabold underline"
            >
              Anggaran
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
            </Link>
          </div>

          {topCategories.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
              Belum ada pengeluaran bulan ini.
            </div>
          ) : (
            <ul className="space-y-4">
              {topCategories.map((cat) => (
                <li key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-bold">{cat.name}</span>
                    <span className="font-money shrink-0 font-bold">
                      {formatCurrency(cat.total, summary.currency, locale)}
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className="h-full border-r-2 border-[#121212]"
                      style={{
                        width: `${Math.min(100, Math.max(6, Math.round(cat.pct)))}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Bento Row 3: Transaksi Terbaru */}
      <section className="neo-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#121212]">
            Transaksi Terbaru
          </h2>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1 text-xs font-extrabold underline"
          >
            Lihat Semua
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
          </Link>
        </div>

        {recentTx.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-8 text-center">
            <p className="text-sm font-bold text-[#121212]">
              Belum ada transaksi tercatat
            </p>
            <p className="text-xs font-medium text-[#525252]">
              Catat transaksi pertamamu dalam kurang dari 7 detik.
            </p>
            <QuickAddButton label="Catat Transaksi Pertama" />
          </div>
        ) : (
          <ul className="divide-y-2 divide-[#121212]/15">
            {recentTx.map((tx) => {
              const isSyncingRow = pendingTxIds.has(tx.id);
              const iconBg =
                tx.type === "income"
                  ? "bg-[#4ADE80]"
                  : tx.type === "expense"
                    ? "bg-[#FF6B6B]"
                    : "bg-[#60A5FA]";

              const prefix =
                tx.type === "income" ? "+" : tx.type === "expense" ? "-" : "";

              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] ${iconBg}`}
                    >
                      {tx.type === "income" ? (
                        <ArrowDownLeft className="h-5 w-5" strokeWidth={2.5} />
                      ) : tx.type === "expense" ? (
                        <ArrowUpRight className="h-5 w-5" strokeWidth={2.5} />
                      ) : (
                        <ArrowLeftRight className="h-5 w-5" strokeWidth={2.5} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#121212]">
                          {tx.payee || tx.categoryName || tx.note || tx.type}
                        </p>
                        {isSyncingRow ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#121212] bg-[#FFDE59] px-1.5 py-0.5 text-[10px] font-extrabold text-[#121212]">
                            <CloudUpload
                              className="h-2.5 w-2.5"
                              strokeWidth={2.5}
                            />
                            Sync
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs font-medium text-[#525252]">
                        {tx.transaction_date} · {tx.accountName}
                        {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-money shrink-0 text-sm font-bold ${
                      tx.type === "income"
                        ? "text-emerald-700"
                        : tx.type === "transfer"
                          ? "text-blue-700"
                          : "text-[#121212]"
                    }`}
                  >
                    {prefix}
                    {formatCurrency(tx.amount, tx.currency, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
