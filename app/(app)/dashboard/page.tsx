import { cacheLife } from "next/cache";
import { Suspense } from "react";
import type { MonthlyTrendPoint } from "@/components/charts/monthly-trend-chart";
import {
  DashboardClient,
  type DashboardAccountPill,
  type DashboardRecentTx,
  type DashboardTopCategory,
} from "@/components/dashboard/dashboard-client";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { getTodayIsoDate } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

function getLastSixMonths(locale: string): {
  startDate: string;
  currentMonthKey: string;
  buckets: MonthlyTrendPoint[];
} {
  const now = new Date();
  const buckets: MonthlyTrendPoint[] = [];

  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat(locale, { month: "short" }).format(d);
    buckets.push({ monthKey, label, income: 0, expense: 0 });
  }

  return {
    startDate: `${buckets[0].monthKey}-01`,
    currentMonthKey: buckets[buckets.length - 1].monthKey,
    buckets,
  };
}

async function DashboardContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();
  const locale = profile?.locale ?? "id-ID";
  const defaultCurrency = profile?.default_currency ?? "IDR";

  if (!activeWorkspace) {
    return (
      <div className="neo-card bg-[#FFDE59] p-6 text-sm font-bold text-[#121212]">
        Workspace belum ditemukan. Pastikan trigger{" "}
        <code>handle_new_user()</code>, policy RLS, dan GRANT sudah aktif di
        Supabase.
      </div>
    );
  }

  const today = getTodayIsoDate();
  const { startDate, currentMonthKey, buckets } = getLastSixMonths(locale);

  const [
    { data: accounts },
    { data: balances },
    { data: monthlySummary },
    { data: recentTx },
    { data: sixMonthTx },
    { data: categories },
    { data: unpaidBills },
  ] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, type, currency")
      .eq("workspace_id", activeWorkspace.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("account_balances")
      .select("account_id, balance, currency")
      .eq("workspace_id", activeWorkspace.id),
    supabase.rpc("monthly_summary", {
      p_workspace_id: activeWorkspace.id,
      p_month: today,
    }),
    supabase
      .from("transactions")
      .select(
        "id, type, amount, transaction_date, payee, note, account_id, category_id"
      )
      .eq("workspace_id", activeWorkspace.id)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("transactions")
      .select("type, amount, transaction_date, category_id")
      .eq("workspace_id", activeWorkspace.id)
      .in("type", ["income", "expense"])
      .gte("transaction_date", startDate),
    supabase
      .from("categories")
      .select("id, name, color")
      .eq("workspace_id", activeWorkspace.id),
    supabase
      .from("bills")
      .select("id, amount, due_date, title")
      .eq("workspace_id", activeWorkspace.id)
      .eq("status", "unpaid")
      .order("due_date", { ascending: true }),
  ]);

  const balanceMap = new Map(
    (balances ?? []).map((b) => [b.account_id, Number(b.balance ?? 0)])
  );
  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const totalsByCurrency = new Map<string, number>();
  for (const acc of accounts ?? []) {
    const currTotal = totalsByCurrency.get(acc.currency) ?? 0;
    totalsByCurrency.set(
      acc.currency,
      currTotal + (balanceMap.get(acc.id) ?? 0)
    );
  }

  const primaryBalance = totalsByCurrency.get(defaultCurrency) ?? 0;

  const bucketMap = new Map(buckets.map((b) => [b.monthKey, b]));
  const monthExpenseByCat = new Map<string, number>();

  for (const tx of sixMonthTx ?? []) {
    const ym = tx.transaction_date.slice(0, 7);
    const amount = Number(tx.amount);
    const bucket = bucketMap.get(ym);
    if (bucket) {
      if (tx.type === "income") bucket.income += amount;
      if (tx.type === "expense") bucket.expense += amount;
    }
    if (ym === currentMonthKey && tx.type === "expense") {
      const catKey = tx.category_id ?? "__uncategorized__";
      monthExpenseByCat.set(
        catKey,
        (monthExpenseByCat.get(catKey) ?? 0) + amount
      );
    }
  }

  const initialTopCategories: DashboardTopCategory[] = Array.from(
    monthExpenseByCat.entries()
  )
    .map(([catId, total]) => {
      const cat = categoryMap.get(catId);
      return {
        id: catId,
        name: cat?.name ?? "Tanpa kategori",
        color: cat?.color ?? "#FB923C",
        total,
      };
    })
    .sort((a, b) => b.total - a.total);

  const primarySummary =
    (monthlySummary ?? []).find((s) => s.currency === defaultCurrency) ??
    monthlySummary?.[0] ?? {
      currency: defaultCurrency,
      income: 0,
      expense: 0,
      net: 0,
    };

  const initialAccounts: DashboardAccountPill[] = (accounts ?? []).map(
    (acc) => ({
      id: acc.id,
      name: acc.name,
      currency: acc.currency,
      balance: balanceMap.get(acc.id) ?? 0,
    })
  );

  const initialRecentTx: DashboardRecentTx[] = (recentTx ?? []).map((tx) => {
    const account = accountMap.get(tx.account_id);
    const category = tx.category_id ? categoryMap.get(tx.category_id) : null;
    return {
      id: tx.id,
      type: tx.type,
      amount: Number(tx.amount),
      transaction_date: tx.transaction_date,
      payee: tx.payee,
      note: tx.note,
      accountName: account?.name ?? "-",
      categoryName: category?.name ?? null,
      currency: account?.currency ?? defaultCurrency,
    };
  });

  return (
    <DashboardClient
      displayName={profile?.full_name ?? "Pengguna"}
      workspaceName={activeWorkspace.name}
      locale={locale}
      defaultCurrency={defaultCurrency}
      currentMonthKey={currentMonthKey}
      initialAccounts={initialAccounts}
      initialPrimaryBalance={primaryBalance}
      initialSummary={{
        currency: primarySummary.currency,
        income: Number(primarySummary.income),
        expense: Number(primarySummary.expense),
        net: Number(primarySummary.net),
      }}
      initialBuckets={buckets}
      initialTopCategories={initialTopCategories}
      initialRecentTx={initialRecentTx}
      initialUnpaidBills={(unpaidBills ?? []).map((b) => ({
        id: b.id,
        title: b.title,
        amount: Number(b.amount),
        due_date: b.due_date,
      }))}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <DashboardContent />
    </Suspense>
  );
}
