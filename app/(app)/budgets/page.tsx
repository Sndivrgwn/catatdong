import Link from "next/link";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Trash2,
} from "lucide-react";
import { BudgetForm } from "@/components/forms/budget-form";
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import {
  copyPreviousMonthBudgets,
  deleteBudget,
} from "@/lib/actions/budgets";
import { formatCurrency } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

function parseMonthParam(rawMonth?: string): { year: number; month: number } {
  if (rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)) {
    const [y, m] = rawMonth.split("-").map(Number);
    if (m >= 1 && m <= 12) {
      return { year: y, month: m };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function shiftMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

async function BudgetsLoader({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  return <BudgetsContent rawMonth={month} />;
}

async function BudgetsContent({ rawMonth }: { rawMonth?: string }) {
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

  const { year, month } = parseMonthParam(rawMonth);
  const currentMonthKey = toMonthKey(year, month);
  const periodStart = `${currentMonthKey}-01`;
  const next = shiftMonth(year, month, 1);
  const prev = shiftMonth(year, month, -1);
  const prevPeriodStart = `${toMonthKey(prev.year, prev.month)}-01`;
  const periodEnd = `${toMonthKey(next.year, next.month)}-01`;

  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));

  const [{ data: categories }, { data: budgets }, { data: expenses }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name, color, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .eq("type", "expense")
        .order("name", { ascending: true }),
      supabase
        .from("budgets")
        .select("id, category_id, period, amount")
        .eq("workspace_id", activeWorkspace.id)
        .eq("period", periodStart),
      supabase
        .from("transactions")
        .select("category_id, amount")
        .eq("workspace_id", activeWorkspace.id)
        .eq("type", "expense")
        .gte("transaction_date", periodStart)
        .lt("transaction_date", periodEnd),
    ]);

  const activeCategories = (categories ?? []).filter((c) => !c.is_archived);
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const spentByCategory = new Map<string, number>();
  for (const tx of expenses ?? []) {
    if (!tx.category_id) continue;
    spentByCategory.set(
      tx.category_id,
      (spentByCategory.get(tx.category_id) ?? 0) + Number(tx.amount)
    );
  }

  const budgetRows = (budgets ?? [])
    .map((b) => {
      const cat = categoryMap.get(b.category_id);
      const limit = Number(b.amount);
      const spent = spentByCategory.get(b.category_id) ?? 0;
      const pct = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;
      return {
        id: b.id,
        categoryName: cat?.name ?? "Kategori",
        categoryColor: cat?.color ?? "#FB923C",
        limit,
        spent,
        remaining: limit - spent,
        pct,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const totalBudget = budgetRows.reduce((sum, r) => sum + r.limit, 0);
  const totalSpent = budgetRows.reduce((sum, r) => sum + r.spent, 0);
  const totalRemaining = totalBudget - totalSpent;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Anggaran</h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Pantau batas pengeluaran bulanan per kategori.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <form action={copyPreviousMonthBudgets} className="w-full sm:w-auto">
            <input
              type="hidden"
              name="workspace_id"
              value={activeWorkspace.id}
            />
            <input type="hidden" name="source_period" value={prevPeriodStart} />
            <input type="hidden" name="target_period" value={periodStart} />
            <button
              type="submit"
              className="neo-btn neo-btn-secondary w-full px-3 py-2 text-xs sm:w-auto"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={2.5} />
              Salin Anggaran Bulan Lalu
            </button>
          </form>

          <div className="inline-flex w-full items-center justify-between gap-1 rounded-md border-2 border-[#121212] bg-white px-2 py-1.5 text-sm font-bold shadow-[3px_3px_0px_0px_#121212] sm:w-auto">
            <Link
              href={`/budgets?month=${toMonthKey(prev.year, prev.month)}`}
              aria-label="Bulan sebelumnya"
              className="rounded p-1 hover:bg-[#FFDE59]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <span className="min-w-28 text-center capitalize">
              {monthLabel}
            </span>
            <Link
              href={`/budgets?month=${toMonthKey(next.year, next.month)}`}
              aria-label="Bulan berikutnya"
              className="rounded p-1 hover:bg-[#FFDE59]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
            </Link>
          </div>
        </div>
      </div>

      {/* Ringkasan Anggaran */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="neo-card p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
            Total Anggaran
          </p>
          <p className="font-money mt-2 text-2xl font-bold">
            {formatCurrency(totalBudget, currency, locale)}
          </p>
        </div>
        <div className="neo-card bg-[#FF6B6B] p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Total Terpakai
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalSpent, currency, locale)}
          </p>
        </div>
        <div
          className={`neo-card p-5 ${
            totalRemaining < 0 ? "bg-[#FB923C]" : "bg-[#4ADE80]"
          }`}
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Sisa Anggaran
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalRemaining, currency, locale)}
          </p>
        </div>
      </section>

      <BudgetForm
        workspaceId={activeWorkspace.id}
        categories={activeCategories}
        defaultMonth={currentMonthKey}
        currency={currency}
        locale={locale}
      />

      {/* Daftar Progress Anggaran Neobrutalism (24px bordered bars) */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Anggaran ({budgetRows.length})
        </h2>

        {budgetRows.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada anggaran untuk {monthLabel}. Atur di atas atau klik
            &ldquo;Salin Anggaran Bulan Lalu&rdquo;.
          </div>
        ) : (
          <div className="space-y-4">
            {budgetRows.map((row) => {
              const isOver = row.pct >= 100;
              const isWarning = !isOver && row.pct >= 80;
              const barBg = isOver
                ? "bg-[#FF6B6B]"
                : isWarning
                  ? "bg-[#FB923C]"
                  : "bg-[#4ADE80]";
              const barWidth = Math.min(row.pct, 100);

              return (
                <div key={row.id} className="neo-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-[#121212]"
                        style={{ backgroundColor: row.categoryColor }}
                      />
                      <span className="text-base font-extrabold">
                        {row.categoryName}
                      </span>

                      {isOver ? (
                        <NeoBadge variant="expense">
                          <AlertTriangle
                            className="h-3 w-3"
                            strokeWidth={2.5}
                          />
                          Overbudget
                        </NeoBadge>
                      ) : isWarning ? (
                        <NeoBadge variant="warning">
                          <AlertTriangle
                            className="h-3 w-3"
                            strokeWidth={2.5}
                          />
                          Hampir Habis!
                        </NeoBadge>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-money text-base font-bold">
                        {Math.round(row.pct)}%
                      </span>
                      <form action={deleteBudget}>
                        <input type="hidden" name="id" value={row.id} />
                        <button
                          type="submit"
                          aria-label="Hapus anggaran"
                          className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B]"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* 24px Neobrutalism Progress Bar */}
                  <div className="mt-3 h-6 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className={`h-full transition-all ${barBg} ${
                        barWidth > 0 && barWidth < 100
                          ? "border-r-2 border-[#121212]"
                          : ""
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs font-bold text-[#525252]">
                    <span>
                      Terpakai:{" "}
                      <span className="font-money text-[#121212]">
                        {formatCurrency(row.spent, currency, locale)}
                      </span>{" "}
                      /{" "}
                      <span className="font-money">
                        {formatCurrency(row.limit, currency, locale)}
                      </span>
                    </span>
                    <span className="font-money text-[#121212]">
                      {row.remaining >= 0 ? "Sisa: " : "Kelebihan: "}
                      {formatCurrency(
                        Math.abs(row.remaining),
                        currency,
                        locale
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <BudgetsLoader searchParams={searchParams} />
    </Suspense>
  );
}
