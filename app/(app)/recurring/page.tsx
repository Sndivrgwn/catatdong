import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { RecurringForm } from "@/components/forms/recurring-form";
import {
  RecurringSection,
  type RecurringRuleListItem,
} from "@/components/forms/recurring-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { getTodayIsoDate } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

function getDaysUntil(isoDate: string, todayIso: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date(ty, tm - 1, td);
  return Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function estimateMonthlyExpense(
  amount: number,
  frequency: string,
  intervalCount: number
): number {
  const safeInterval = Math.max(1, intervalCount);
  if (frequency === "daily") return (amount * 30) / safeInterval;
  if (frequency === "weekly") return (amount * 4.33) / safeInterval;
  if (frequency === "monthly") return amount / safeInterval;
  if (frequency === "yearly") return amount / (12 * safeInterval);
  return 0;
}

async function RecurringContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();
  const locale = profile?.locale ?? "id-ID";
  const defaultCurrency = profile?.default_currency ?? "IDR";

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const today = getTodayIsoDate();

  const [{ data: accounts }, { data: categories }, { data: rules }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, currency, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("categories")
        .select("id, name, type, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("name", { ascending: true }),
      supabase
        .from("recurring_rules")
        .select(
          "id, account_id, category_id, type, amount, note, frequency, interval_count, start_date, end_date, next_run_date, is_active"
        )
        .eq("workspace_id", activeWorkspace.id)
        .order("is_active", { ascending: false })
        .order("next_run_date", { ascending: true }),
    ]);

  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const activeCategories = (categories ?? []).filter((c) => !c.is_archived);
  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const ruleItems: RecurringRuleListItem[] = (rules ?? []).map((rule) => {
    const account = accountMap.get(rule.account_id);
    const category = rule.category_id
      ? categoryMap.get(rule.category_id)
      : null;
    const amount = Number(rule.amount);

    return {
      id: rule.id,
      account_id: rule.account_id,
      category_id: rule.category_id,
      type: rule.type as "income" | "expense",
      amount,
      note: rule.note,
      frequency: rule.frequency,
      interval_count: rule.interval_count,
      end_date: rule.end_date,
      next_run_date: rule.next_run_date,
      is_active: rule.is_active,
      accountName: account?.name ?? "-",
      categoryName: category?.name ?? null,
      currency: account?.currency ?? defaultCurrency,
      daysUntil: getDaysUntil(rule.next_run_date, today),
      estMonthlyExpense: estimateMonthlyExpense(
        amount,
        rule.frequency,
        rule.interval_count
      ),
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Transaksi Berulang
        </h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Otomatiskan tagihan rutin & pemasukan berkala dengan pengingat jatuh
          tempo.
        </p>
      </div>

      <RecurringSection
        workspaceId={activeWorkspace.id}
        rules={ruleItems}
        defaultCurrency={defaultCurrency}
        locale={locale}
        formSlot={
          <RecurringForm
            workspaceId={activeWorkspace.id}
            accounts={activeAccounts}
            categories={activeCategories}
            locale={locale}
          />
        }
      />
    </div>
  );
}

export default function RecurringPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <RecurringContent />
    </Suspense>
  );
}
