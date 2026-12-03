import Link from "next/link";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import {
  MonthlyTrendChart,
  type MonthlyTrendPoint,
} from "@/components/charts/monthly-trend-chart";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { QuickAddButton } from "@/components/ui/quick-add-button";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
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
  let totalMonthExpense = 0;

  for (const tx of sixMonthTx ?? []) {
    const ym = tx.transaction_date.slice(0, 7);
    const amount = Number(tx.amount);
    const bucket = bucketMap.get(ym);
    if (bucket) {
      if (tx.type === "income") bucket.income += amount;
      if (tx.type === "expense") bucket.expense += amount;
    }
    if (ym === currentMonthKey && tx.type === "expense") {
      totalMonthExpense += amount;
      const catKey = tx.category_id ?? "__uncategorized__";
      monthExpenseByCat.set(
        catKey,
        (monthExpenseByCat.get(catKey) ?? 0) + amount
      );
    }
  }

  const topCategories = Array.from(monthExpenseByCat.entries())
    .map(([catId, total]) => {
      const cat = categoryMap.get(catId);
      return {
        id: catId,
        name: cat?.name ?? "Tanpa kategori",
        color: cat?.color ?? "#FB923C",
        total,
        pct: totalMonthExpense > 0 ? (total / totalMonthExpense) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const primarySummary =
    (monthlySummary ?? []).find((s) => s.currency === defaultCurrency) ??
    monthlySummary?.[0] ?? {
      currency: defaultCurrency,
      income: 0,
      expense: 0,
      net: 0,
    };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#121212]">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Halo, {profile?.full_name ?? "Pengguna"} · {activeWorkspace.name}
          </p>
        </div>

        <QuickAddButton label="Catat Transaksi" />
      </div>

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
            {(accounts ?? []).slice(0, 4).map((acc) => (
              <Link
                key={acc.id}
                href="/accounts"
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#121212] bg-[#FAF9F6] px-3 py-1 text-xs font-bold hover:bg-[#FFDE59]"
              >
                <span>{acc.name}</span>
                <span className="font-money text-[#525252]">
                  {formatCurrency(
                    balanceMap.get(acc.id) ?? 0,
                    acc.currency,
                    locale
                  )}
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
            +
            {formatCurrency(
              Number(primarySummary.income),
              primarySummary.currency,
              locale
            )}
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
            -
            {formatCurrency(
              Number(primarySummary.expense),
              primarySummary.currency,
              locale
            )}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/80">Bulan ini</p>
        </div>
      </section>

      {/* Bento Row 2: 6-Month Bar Chart + Top Pengeluaran */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MonthlyTrendChart
            data={buckets}
            currency={primarySummary.currency}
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
                      {formatCurrency(
                        cat.total,
                        primarySummary.currency,
                        locale
                      )}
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

        {(recentTx ?? []).length === 0 ? (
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
            {(recentTx ?? []).map((tx) => {
              const account = accountMap.get(tx.account_id);
              const category = tx.category_id
                ? categoryMap.get(tx.category_id)
                : null;
              const currency = account?.currency ?? defaultCurrency;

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
                      <p className="truncate text-sm font-bold text-[#121212]">
                        {tx.payee || category?.name || tx.note || tx.type}
                      </p>
                      <p className="truncate text-xs font-medium text-[#525252]">
                        {tx.transaction_date} · {account?.name ?? "-"}
                        {category ? ` · ${category.name}` : ""}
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
                    {formatCurrency(Number(tx.amount), currency, locale)}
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

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <DashboardContent />
    </Suspense>
  );
}
