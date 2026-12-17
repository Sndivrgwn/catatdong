"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  CashflowBarChart,
  type CashflowBarPoint,
} from "@/components/charts/cashflow-bar-chart";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { InfographicExportButton } from "@/components/reports/infographic-export-modal";
import { NeoBadge } from "@/components/ui/neo";
import type { InfographicCategoryRow } from "@/lib/infographic-renderer";
import { formatCurrency } from "@/lib/money";

function formatDeltaPct(current: number, previous: number): string | null {
  if (previous === 0) return current > 0 ? "+100%" : null;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export function ReportsClient({
  workspaceId,
  workspaceName,
  view,
  monthKey,
  selectedYear,
  currentStart,
  currentEnd,
  prevStart,
  prevEnd,
  periodLabel,
  prevPeriodLabel,
  prevHref,
  nextHref,
  currency,
  locale,
  initialIncome,
  initialExpense,
  initialPrevIncome,
  initialPrevExpense,
  initialBuckets,
  initialExpenseRows,
  initialIncomeRows,
}: {
  workspaceId: string;
  workspaceName: string;
  view: "monthly" | "yearly";
  monthKey: string;
  selectedYear: number;
  currentStart: string;
  currentEnd: string;
  prevStart: string;
  prevEnd: string;
  periodLabel: string;
  prevPeriodLabel: string;
  prevHref: string;
  nextHref: string;
  currency: string;
  locale: string;
  initialIncome: number;
  initialExpense: number;
  initialPrevIncome: number;
  initialPrevExpense: number;
  initialBuckets: CashflowBarPoint[];
  initialExpenseRows: InfographicCategoryRow[];
  initialIncomeRows: InfographicCategoryRow[];
}) {
  const { mutations } = useOptimisticStore();

  const stats = useMemo(() => {
    let currentIncome = initialIncome;
    let currentExpense = initialExpense;
    let prevIncome = initialPrevIncome;
    let prevExpense = initialPrevExpense;

    const buckets = initialBuckets.map((b) => ({ ...b }));
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    const expCatMap = new Map(
      initialExpenseRows.map((r) => [r.id, { ...r }])
    );
    const incCatMap = new Map(
      initialIncomeRows.map((r) => [r.id, { ...r }])
    );

    const applyDelta = (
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
      const delta = sign * tx.amount;
      const date = tx.transaction_date;
      const ym = date.slice(0, 7);

      const bucket = bucketMap.get(ym);
      if (bucket) {
        if (tx.type === "income")
          bucket.income = Math.max(0, bucket.income + delta);
        if (tx.type === "expense")
          bucket.expense = Math.max(0, bucket.expense + delta);
      }

      if (date >= currentStart && date < currentEnd) {
        const catKey = tx.category_id ?? "__uncategorized__";
        if (tx.type === "income") {
          currentIncome = Math.max(0, currentIncome + delta);
          const existing = incCatMap.get(catKey);
          if (existing) {
            existing.total = Math.max(0, existing.total + delta);
          } else if (delta > 0) {
            incCatMap.set(catKey, {
              id: catKey,
              name: tx.categoryName ?? "Tanpa kategori",
              color: tx.categoryColor ?? "#4ADE80",
              total: delta,
              pct: 0,
            });
          }
        } else if (tx.type === "expense") {
          currentExpense = Math.max(0, currentExpense + delta);
          const existing = expCatMap.get(catKey);
          if (existing) {
            existing.total = Math.max(0, existing.total + delta);
          } else if (delta > 0) {
            expCatMap.set(catKey, {
              id: catKey,
              name: tx.categoryName ?? "Tanpa kategori",
              color: tx.categoryColor ?? "#FF6B6B",
              total: delta,
              pct: 0,
            });
          }
        }
      }

      if (date >= prevStart && date < prevEnd) {
        if (tx.type === "income") prevIncome = Math.max(0, prevIncome + delta);
        if (tx.type === "expense")
          prevExpense = Math.max(0, prevExpense + delta);
      }
    };

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "transaction:create") {
        applyDelta(p.data, 1);
      } else if (p.kind === "recurring:run_now") {
        applyDelta(p.transaction, 1);
      } else if (p.kind === "transaction:update") {
        if (p.previous) applyDelta(p.previous, -1);
        applyDelta(p.data, 1);
      } else if (p.kind === "transaction:delete" && p.snapshot) {
        applyDelta(p.snapshot, -1);
      }
    }

    const currentNet = currentIncome - currentExpense;
    const prevNet = prevIncome - prevExpense;
    const savingsRate =
      currentIncome > 0 ? Math.round((currentNet / currentIncome) * 100) : 0;

    const expenseRows = Array.from(expCatMap.values())
      .filter((r) => r.total > 0)
      .map((r) => ({
        ...r,
        pct: currentExpense > 0 ? (r.total / currentExpense) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const incomeRows = Array.from(incCatMap.values())
      .filter((r) => r.total > 0)
      .map((r) => ({
        ...r,
        pct: currentIncome > 0 ? (r.total / currentIncome) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const chartTitle =
      view === "yearly"
        ? `Arus Kas Bulanan (${selectedYear})`
        : `Tren 6 Bulan hingga ${periodLabel}`;

    return {
      workspaceName,
      periodLabel,
      prevPeriodLabel,
      view,
      currency,
      locale,
      currentIncome,
      currentExpense,
      currentNet,
      prevIncome,
      prevExpense,
      prevNet,
      savingsRate,
      incomeDelta: formatDeltaPct(currentIncome, prevIncome),
      expenseDelta: formatDeltaPct(currentExpense, prevExpense),
      netDelta: formatDeltaPct(currentNet, prevNet),
      chartTitle,
      chartBuckets: buckets,
      expenseRows,
      incomeRows,
    };
  }, [
    mutations,
    workspaceName,
    periodLabel,
    prevPeriodLabel,
    view,
    selectedYear,
    currentStart,
    currentEnd,
    prevStart,
    prevEnd,
    currency,
    locale,
    initialIncome,
    initialExpense,
    initialPrevIncome,
    initialPrevExpense,
    initialBuckets,
    initialExpenseRows,
    initialIncomeRows,
  ]);

  return (
    <div className="space-y-6">
      {/* Header & Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Laporan</h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Analisis arus kas, rasio tabungan, dan export infografis PNG.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="inline-flex w-full rounded-md border-2 border-[#121212] bg-white p-0.5 sm:w-auto">
            <Link
              href={`/reports?view=monthly&month=${monthKey}`}
              className={`flex-1 rounded px-3 py-1.5 text-center text-xs font-extrabold sm:flex-none ${
                view === "monthly" ? "bg-[#FFDE59]" : "hover:bg-[#FAF9F6]"
              }`}
            >
              Bulanan
            </Link>
            <Link
              href={`/reports?view=yearly&year=${selectedYear}`}
              className={`flex-1 rounded px-3 py-1.5 text-center text-xs font-extrabold sm:flex-none ${
                view === "yearly" ? "bg-[#FFDE59]" : "hover:bg-[#FAF9F6]"
              }`}
            >
              Tahunan
            </Link>
          </div>

          <div className="inline-flex w-full items-center justify-between gap-1 rounded-md border-2 border-[#121212] bg-white px-2 py-1.5 text-sm font-bold shadow-[3px_3px_0px_0px_#121212] sm:w-auto">
            <Link
              href={prevHref}
              aria-label="Periode sebelumnya"
              className="rounded p-1 hover:bg-[#FFDE59]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <span className="min-w-28 text-center capitalize">
              {periodLabel}
            </span>
            <Link
              href={nextHref}
              aria-label="Periode berikutnya"
              className="rounded p-1 hover:bg-[#FFDE59]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
            </Link>
          </div>

          <InfographicExportButton stats={stats} />

          <a
            href={`/api/export?workspace_id=${encodeURIComponent(workspaceId)}`}
            className="neo-btn neo-btn-secondary w-full px-3 py-2 text-xs sm:w-auto"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
            CSV
          </a>
        </div>
      </div>

      {/* Ringkasan & Perbandingan Periode */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="neo-card bg-[#4ADE80] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider">
              Pemasukan
            </p>
            {stats.incomeDelta ? (
              <NeoBadge variant="neutral">{stats.incomeDelta}</NeoBadge>
            ) : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            +{formatCurrency(stats.currentIncome, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(stats.prevIncome, currency, locale)}
            </span>
          </p>
        </div>

        <div className="neo-card bg-[#FF6B6B] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider">
              Pengeluaran
            </p>
            {stats.expenseDelta ? (
              <NeoBadge variant="neutral">{stats.expenseDelta}</NeoBadge>
            ) : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            -{formatCurrency(stats.currentExpense, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(stats.prevExpense, currency, locale)}
            </span>
          </p>
        </div>

        <div
          className={`neo-card p-5 ${
            stats.currentNet >= 0 ? "bg-[#FFDE59]" : "bg-[#FB923C]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider">
              Arus Kas Bersih
            </p>
            {stats.netDelta ? (
              <NeoBadge variant="neutral">{stats.netDelta}</NeoBadge>
            ) : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            {stats.currentNet >= 0 ? "+" : ""}
            {formatCurrency(stats.currentNet, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(stats.prevNet, currency, locale)}
            </span>
          </p>
        </div>

        <div className="neo-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
              Rasio Tabungan
            </p>
            {stats.savingsRate >= 0 ? (
              <TrendingUp
                className="h-4 w-4 text-emerald-700"
                strokeWidth={2.5}
              />
            ) : (
              <TrendingDown
                className="h-4 w-4 text-rose-700"
                strokeWidth={2.5}
              />
            )}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            {stats.savingsRate}%
          </p>
          <p className="mt-1 text-xs font-medium text-[#525252]">
            Target ideal ≥ 20% dari pemasukan
          </p>
        </div>
      </section>

      {/* Grafik Arus Kas */}
      <CashflowBarChart
        title={stats.chartTitle}
        data={stats.chartBuckets}
        currency={currency}
        locale={locale}
      />

      {/* Rincian Kategori */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="neo-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Pengeluaran per Kategori
            </h2>
            <NeoBadge variant="expense">{stats.expenseRows.length}</NeoBadge>
          </div>

          {stats.expenseRows.length === 0 ? (
            <p className="rounded-md border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
              Belum ada pengeluaran pada {periodLabel}.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {stats.expenseRows.map((row) => (
                <li key={row.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-bold">{row.name}</span>
                    <span className="font-money shrink-0 font-bold">
                      {formatCurrency(row.total, currency, locale)}{" "}
                      <span className="text-xs text-[#525252]">
                        ({Math.round(row.pct)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className="h-full border-r-2 border-[#121212]"
                      style={{
                        width: `${Math.min(100, Math.max(4, Math.round(row.pct)))}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="neo-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Pemasukan per Kategori
            </h2>
            <NeoBadge variant="income">{stats.incomeRows.length}</NeoBadge>
          </div>

          {stats.incomeRows.length === 0 ? (
            <p className="rounded-md border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
              Belum ada pemasukan pada {periodLabel}.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {stats.incomeRows.map((row) => (
                <li key={row.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-bold">{row.name}</span>
                    <span className="font-money shrink-0 font-bold">
                      {formatCurrency(row.total, currency, locale)}{" "}
                      <span className="text-xs text-[#525252]">
                        ({Math.round(row.pct)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className="h-full border-r-2 border-[#121212]"
                      style={{
                        width: `${Math.min(100, Math.max(4, Math.round(row.pct)))}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
