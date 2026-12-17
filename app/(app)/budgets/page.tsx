import Link from "next/link";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BudgetForm } from "@/components/forms/budget-form";
import {
  BudgetSection,
  CopyPreviousBudgetsButton,
  type BudgetListRow,
} from "@/components/forms/budget-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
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

  const budgetRows: BudgetListRow[] = (budgets ?? [])
    .map((b) => {
      const cat = categoryMap.get(b.category_id);
      const limit = Number(b.amount);
      const spent = spentByCategory.get(b.category_id) ?? 0;
      const pct = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;
      return {
        id: b.id,
        categoryId: b.category_id,
        categoryName: cat?.name ?? "Kategori",
        categoryColor: cat?.color ?? "#FB923C",
        limit,
        spent,
        remaining: limit - spent,
        pct,
      };
    })
    .sort((a, b) => b.pct - a.pct);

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
          <CopyPreviousBudgetsButton
            workspaceId={activeWorkspace.id}
            sourcePeriod={prevPeriodStart}
            targetPeriod={periodStart}
          />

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

      <BudgetSection
        rows={budgetRows}
        periodStart={periodStart}
        periodEnd={periodEnd}
        monthLabel={monthLabel}
        currency={currency}
        locale={locale}
        formSlot={
          <BudgetForm
            workspaceId={activeWorkspace.id}
            categories={activeCategories}
            defaultMonth={currentMonthKey}
            currency={currency}
            locale={locale}
          />
        }
      />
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
