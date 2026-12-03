import Link from "next/link";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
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
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { formatCurrency } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

type ReportsSearchParams = {
  view?: string;
  month?: string;
  year?: string;
};

function parseMonth(raw?: string): { year: number; month: number } {
  if (raw && /^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split("-").map(Number);
    if (m >= 1 && m <= 12) return { year: y, month: m };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function parseYear(raw?: string): number {
  if (raw && /^\d{4}$/.test(raw)) {
    const y = Number(raw);
    if (y >= 2000 && y <= 2100) return y;
  }
  return new Date().getFullYear();
}

function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function formatDeltaPct(current: number, previous: number): string | null {
  if (previous === 0) return current > 0 ? "+100%" : null;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

async function ReportsLoader({
  searchParams,
}: {
  searchParams: Promise<ReportsSearchParams>;
}) {
  const params = await searchParams;
  return <ReportsContent params={params} />;
}

async function ReportsContent({ params }: { params: ReportsSearchParams }) {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();

  const locale = profile?.locale ?? "id-ID";
  const currency = profile?.default_currency ?? "IDR";

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const view: "monthly" | "yearly" =
    params.view === "yearly" ? "yearly" : "monthly";

  const { year: mYear, month: mMonth } = parseMonth(params.month);
  const selectedYear = view === "yearly" ? parseYear(params.year) : mYear;

  // Tentukan rentang periode aktif & periode pembanding
  let currentStart: string;
  let currentEnd: string;
  let prevStart: string;
  let prevEnd: string;
  let periodLabel: string;
  let prevPeriodLabel: string;
  let prevHref: string;
  let nextHref: string;
  let queryStart: string;
  const chartBuckets: CashflowBarPoint[] = [];

  if (view === "yearly") {
    currentStart = `${selectedYear}-01-01`;
    currentEnd = `${selectedYear + 1}-01-01`;
    prevStart = `${selectedYear - 1}-01-01`;
    prevEnd = `${selectedYear}-01-01`;
    queryStart = prevStart;
    periodLabel = `Tahun ${selectedYear}`;
    prevPeriodLabel = `Tahun ${selectedYear - 1}`;
    prevHref = `/reports?view=yearly&year=${selectedYear - 1}`;
    nextHref = `/reports?view=yearly&year=${selectedYear + 1}`;

    for (let m = 1; m <= 12; m += 1) {
      const label = new Intl.DateTimeFormat(locale, { month: "short" }).format(
        new Date(selectedYear, m - 1, 1)
      );
      chartBuckets.push({
        key: toMonthKey(selectedYear, m),
        label,
        income: 0,
        expense: 0,
      });
    }
  } else {
    const prevM = shiftMonth(mYear, mMonth, -1);
    const nextM = shiftMonth(mYear, mMonth, 1);
    const sixBack = shiftMonth(mYear, mMonth, -5);

    currentStart = `${toMonthKey(mYear, mMonth)}-01`;
    currentEnd = `${toMonthKey(nextM.year, nextM.month)}-01`;
    prevStart = `${toMonthKey(prevM.year, prevM.month)}-01`;
    prevEnd = currentStart;
    queryStart = `${toMonthKey(sixBack.year, sixBack.month)}-01`;

    periodLabel = new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    }).format(new Date(mYear, mMonth - 1, 1));
    prevPeriodLabel = new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
    }).format(new Date(prevM.year, prevM.month - 1, 1));
    prevHref = `/reports?view=monthly&month=${toMonthKey(prevM.year, prevM.month)}`;
    nextHref = `/reports?view=monthly&month=${toMonthKey(nextM.year, nextM.month)}`;

    for (let offset = -5; offset <= 0; offset += 1) {
      const shifted = shiftMonth(mYear, mMonth, offset);
      const label = new Intl.DateTimeFormat(locale, { month: "short" }).format(
        new Date(shifted.year, shifted.month - 1, 1)
      );
      chartBuckets.push({
        key: toMonthKey(shifted.year, shifted.month),
        label,
        income: 0,
        expense: 0,
      });
    }
  }

  const [{ data: transactions }, { data: categories }] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, transaction_date, category_id")
      .eq("workspace_id", activeWorkspace.id)
      .in("type", ["income", "expense"])
      .gte("transaction_date", queryStart)
      .lt("transaction_date", currentEnd),
    supabase
      .from("categories")
      .select("id, name, color")
      .eq("workspace_id", activeWorkspace.id),
  ]);

  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));
  const bucketMap = new Map(chartBuckets.map((b) => [b.key, b]));

  let currentIncome = 0;
  let currentExpense = 0;
  let prevIncome = 0;
  let prevExpense = 0;

  const expenseByCategory = new Map<string, number>();
  const incomeByCategory = new Map<string, number>();

  for (const tx of transactions ?? []) {
    const amount = Number(tx.amount);
    const date = tx.transaction_date;
    const ym = date.slice(0, 7);

    // Isi chart bucket
    const bucket = bucketMap.get(ym);
    if (bucket) {
      if (tx.type === "income") bucket.income += amount;
      if (tx.type === "expense") bucket.expense += amount;
    }

    // Periode aktif
    if (date >= currentStart && date < currentEnd) {
      const catKey = tx.category_id ?? "__uncategorized__";
      if (tx.type === "income") {
        currentIncome += amount;
        incomeByCategory.set(catKey, (incomeByCategory.get(catKey) ?? 0) + amount);
      } else if (tx.type === "expense") {
        currentExpense += amount;
        expenseByCategory.set(
          catKey,
          (expenseByCategory.get(catKey) ?? 0) + amount
        );
      }
    }

    // Periode pembanding
    if (date >= prevStart && date < prevEnd) {
      if (tx.type === "income") prevIncome += amount;
      if (tx.type === "expense") prevExpense += amount;
    }
  }

  const currentNet = currentIncome - currentExpense;
  const prevNet = prevIncome - prevExpense;
  const savingsRate =
    currentIncome > 0 ? Math.round((currentNet / currentIncome) * 100) : 0;

  const incomeDelta = formatDeltaPct(currentIncome, prevIncome);
  const expenseDelta = formatDeltaPct(currentExpense, prevExpense);
  const netDelta = formatDeltaPct(currentNet, prevNet);

  const toCategoryRows = (
    map: Map<string, number>,
    total: number,
    fallbackColor: string
  ) =>
    Array.from(map.entries())
      .map(([id, sum]) => {
        const cat = categoryMap.get(id);
        return {
          id,
          name: cat?.name ?? "Tanpa kategori",
          color: cat?.color ?? fallbackColor,
          total: sum,
          pct: total > 0 ? (sum / total) * 100 : 0,
        };
      })
      .sort((a, b) => b.total - a.total);

  const expenseRows = toCategoryRows(
    expenseByCategory,
    currentExpense,
    "#FF6B6B"
  );
  const incomeRows = toCategoryRows(incomeByCategory, currentIncome, "#4ADE80");

  return (
    <div className="space-y-6">
      {/* Header & Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Laporan</h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Analisis arus kas, rasio tabungan, dan perbandingan periode.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="inline-flex w-full rounded-md border-2 border-[#121212] bg-white p-0.5 sm:w-auto">
            <Link
              href={`/reports?view=monthly&month=${toMonthKey(mYear, mMonth)}`}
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

          <a
            href={`/api/export?workspace_id=${encodeURIComponent(activeWorkspace.id)}`}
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
            {incomeDelta ? (
              <NeoBadge variant="neutral">{incomeDelta}</NeoBadge>
            ) : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            +{formatCurrency(currentIncome, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(prevIncome, currency, locale)}
            </span>
          </p>
        </div>

        <div className="neo-card bg-[#FF6B6B] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider">
              Pengeluaran
            </p>
            {expenseDelta ? (
              <NeoBadge variant="neutral">{expenseDelta}</NeoBadge>
            ) : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            -{formatCurrency(currentExpense, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(prevExpense, currency, locale)}
            </span>
          </p>
        </div>

        <div
          className={`neo-card p-5 ${
            currentNet >= 0 ? "bg-[#FFDE59]" : "bg-[#FB923C]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider">
              Arus Kas Bersih
            </p>
            {netDelta ? <NeoBadge variant="neutral">{netDelta}</NeoBadge> : null}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">
            {currentNet >= 0 ? "+" : ""}
            {formatCurrency(currentNet, currency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/75">
            vs {prevPeriodLabel}:{" "}
            <span className="font-money">
              {formatCurrency(prevNet, currency, locale)}
            </span>
          </p>
        </div>

        <div className="neo-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
              Rasio Tabungan
            </p>
            {savingsRate >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-700" strokeWidth={2.5} />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-700" strokeWidth={2.5} />
            )}
          </div>
          <p className="font-money mt-3 text-2xl font-bold">{savingsRate}%</p>
          <p className="mt-1 text-xs font-medium text-[#525252]">
            Target ideal ≥ 20% dari pemasukan
          </p>
        </div>
      </section>

      {/* Grafik Arus Kas */}
      <CashflowBarChart
        title={
          view === "yearly"
            ? `Arus Kas Bulanan (${selectedYear})`
            : `Tren 6 Bulan hingga ${periodLabel}`
        }
        data={chartBuckets}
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
            <NeoBadge variant="expense">{expenseRows.length}</NeoBadge>
          </div>

          {expenseRows.length === 0 ? (
            <p className="rounded-md border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
              Belum ada pengeluaran pada {periodLabel}.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {expenseRows.map((row) => (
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
            <NeoBadge variant="income">{incomeRows.length}</NeoBadge>
          </div>

          {incomeRows.length === 0 ? (
            <p className="rounded-md border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
              Belum ada pemasukan pada {periodLabel}.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {incomeRows.map((row) => (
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

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<ReportsSearchParams>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <ReportsLoader searchParams={searchParams} />
    </Suspense>
  );
}
