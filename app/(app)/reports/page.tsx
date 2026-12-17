import { cacheLife } from "next/cache";
import { Suspense } from "react";
import type { CashflowBarPoint } from "@/components/charts/cashflow-bar-chart";
import { ReportsClient } from "@/components/reports/reports-client";
import { PageSkeleton } from "@/components/ui/page-skeleton";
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

    const bucket = bucketMap.get(ym);
    if (bucket) {
      if (tx.type === "income") bucket.income += amount;
      if (tx.type === "expense") bucket.expense += amount;
    }

    if (date >= currentStart && date < currentEnd) {
      const catKey = tx.category_id ?? "__uncategorized__";
      if (tx.type === "income") {
        currentIncome += amount;
        incomeByCategory.set(
          catKey,
          (incomeByCategory.get(catKey) ?? 0) + amount
        );
      } else if (tx.type === "expense") {
        currentExpense += amount;
        expenseByCategory.set(
          catKey,
          (expenseByCategory.get(catKey) ?? 0) + amount
        );
      }
    }

    if (date >= prevStart && date < prevEnd) {
      if (tx.type === "income") prevIncome += amount;
      if (tx.type === "expense") prevExpense += amount;
    }
  }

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
    <ReportsClient
      workspaceId={activeWorkspace.id}
      workspaceName={activeWorkspace.name}
      view={view}
      monthKey={toMonthKey(mYear, mMonth)}
      selectedYear={selectedYear}
      currentStart={currentStart}
      currentEnd={currentEnd}
      prevStart={prevStart}
      prevEnd={prevEnd}
      periodLabel={periodLabel}
      prevPeriodLabel={prevPeriodLabel}
      prevHref={prevHref}
      nextHref={nextHref}
      currency={currency}
      locale={locale}
      initialIncome={currentIncome}
      initialExpense={currentExpense}
      initialPrevIncome={prevIncome}
      initialPrevExpense={prevExpense}
      initialBuckets={chartBuckets}
      initialExpenseRows={expenseRows}
      initialIncomeRows={incomeRows}
    />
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
