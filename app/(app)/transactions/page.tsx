import Link from "next/link";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { CsvImportExport } from "@/components/forms/csv-import-export";
import { TransactionForm } from "@/components/forms/transaction-form";
import {
  TransactionList,
  type TransactionListItem,
} from "@/components/forms/transaction-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { requireAuthContext } from "@/lib/queries/session";

const PAGE_SIZE = 25;

const FILTER_TABS = [
  { value: "all", label: "Semua", activeBg: "bg-[#FFDE59]" },
  { value: "expense", label: "Pengeluaran", activeBg: "bg-[#FF6B6B]" },
  { value: "income", label: "Pemasukan", activeBg: "bg-[#4ADE80]" },
  { value: "transfer", label: "Transfer", activeBg: "bg-[#60A5FA]" },
] as const;

type SearchParamsShape = {
  type?: string;
  q?: string;
  account?: string;
  category?: string;
  before?: string;
};

function buildTransactionsHref(
  params: SearchParamsShape,
  overrides: Partial<SearchParamsShape>
): string {
  const merged = { ...params, ...overrides };
  const sp = new URLSearchParams();
  if (merged.type && merged.type !== "all") sp.set("type", merged.type);
  if (merged.q?.trim()) sp.set("q", merged.q.trim());
  if (merged.account) sp.set("account", merged.account);
  if (merged.category) sp.set("category", merged.category);
  if (merged.before) sp.set("before", merged.before);
  const qs = sp.toString();
  return qs ? `/transactions?${qs}` : "/transactions";
}

async function TransactionsLoader({
  searchParams,
}: {
  searchParams: Promise<SearchParamsShape>;
}) {
  const params = await searchParams;
  return <TransactionsContent params={params} />;
}

async function TransactionsContent({ params }: { params: SearchParamsShape }) {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();

  const locale = profile?.locale ?? "id-ID";

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const activeFilter =
    params.type === "income" ||
    params.type === "expense" ||
    params.type === "transfer"
      ? params.type
      : "all";
  const rawQuery = (params.q ?? "").trim();
  const safeQuery = rawQuery.replace(/[%(),]/g, "").slice(0, 80);
  const accountFilter = params.account ?? "";
  const categoryFilter = params.category ?? "";
  const beforeCursor =
    params.before && /^\d{4}-\d{2}-\d{2}$/.test(params.before)
      ? params.before
      : "";

  let txQuery = supabase
    .from("transactions")
    .select(
      "id, type, amount, transaction_date, payee, note, account_id, to_account_id, category_id"
    )
    .eq("workspace_id", activeWorkspace.id)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (activeFilter !== "all") {
    txQuery = txQuery.eq("type", activeFilter);
  }
  if (accountFilter) {
    txQuery = txQuery.or(
      `account_id.eq.${accountFilter},to_account_id.eq.${accountFilter}`
    );
  }
  if (categoryFilter) {
    txQuery = txQuery.eq("category_id", categoryFilter);
  }
  if (safeQuery) {
    txQuery = txQuery.or(
      `payee.ilike.%${safeQuery}%,note.ilike.%${safeQuery}%`
    );
  }
  if (beforeCursor) {
    txQuery = txQuery.lt("transaction_date", beforeCursor);
  }

  const [{ data: accounts }, { data: categories }, { data: rawTransactions }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, type, currency, billing_day, due_day, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("categories")
        .select("id, name, type, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("name", { ascending: true }),
      txQuery,
    ]);

  const rows = rawTransactions ?? [];
  const hasMore = rows.length > PAGE_SIZE;
  const pageRows = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const nextCursor = hasMore
    ? pageRows[pageRows.length - 1]?.transaction_date
    : undefined;

  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const activeCategories = (categories ?? []).filter((c) => !c.is_archived);
  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const listItems: TransactionListItem[] = pageRows.map((tx) => {
    const account = accountMap.get(tx.account_id);
    const toAccount = tx.to_account_id
      ? accountMap.get(tx.to_account_id)
      : null;
    const category = tx.category_id ? categoryMap.get(tx.category_id) : null;
    return {
      id: tx.id,
      type: tx.type,
      amount: Number(tx.amount),
      transaction_date: tx.transaction_date,
      payee: tx.payee,
      note: tx.note,
      account_id: tx.account_id,
      to_account_id: tx.to_account_id,
      category_id: tx.category_id,
      accountName: account?.name ?? "Akun",
      toAccountName: toAccount?.name ?? null,
      categoryName: category?.name ?? null,
      currency: account?.currency ?? "IDR",
    };
  });

  const hasActiveFilters = Boolean(
    rawQuery ||
      accountFilter ||
      categoryFilter ||
      activeFilter !== "all" ||
      beforeCursor
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Transaksi</h1>
          <p className="mt-0.5 text-sm font-medium text-[#525252]">
            Catat pemasukan, pengeluaran, dan transfer antar dompet.
          </p>
        </div>
      </div>

      <CsvImportExport
        workspaceId={activeWorkspace.id}
        accounts={activeAccounts}
        activeType={activeFilter}
      />

      <TransactionForm
        workspaceId={activeWorkspace.id}
        accounts={activeAccounts}
        categories={activeCategories}
        locale={locale}
      />

      {/* Filter & Pencarian */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
            Riwayat Transaksi ({listItems.length}
            {hasMore ? "+" : ""})
          </h2>
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.value;
              return (
                <Link
                  key={tab.value}
                  href={buildTransactionsHref(params, {
                    type: tab.value,
                    before: undefined,
                  })}
                  className={`rounded-full border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
                    isSelected
                      ? `${tab.activeBg} shadow-[2px_2px_0px_0px_#121212]`
                      : "bg-white hover:bg-[#FAF9F6]"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>

        <form
          method="get"
          action="/transactions"
          className="neo-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {activeFilter !== "all" ? (
            <input type="hidden" name="type" value={activeFilter} />
          ) : null}

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#525252]"
              strokeWidth={2.5}
            />
            <input
              type="search"
              name="q"
              defaultValue={rawQuery}
              placeholder="Cari penerima / catatan..."
              className="neo-input pl-9 text-sm"
            />
          </div>

          <select
            name="account"
            defaultValue={accountFilter}
            className="neo-input text-sm"
          >
            <option value="">Semua akun</option>
            {(accounts ?? []).map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            name="category"
            defaultValue={categoryFilter}
            className="neo-input text-sm"
          >
            <option value="">Semua kategori</option>
            {(categories ?? []).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="neo-btn neo-btn-primary flex-1 py-2 text-sm"
            >
              Terapkan
            </button>
            {hasActiveFilters ? (
              <Link
                href="/transactions"
                className="neo-btn neo-btn-secondary px-3 py-2 text-sm"
              >
                Reset
              </Link>
            ) : null}
          </div>
        </form>

        <TransactionList
          items={listItems}
          locale={locale}
          filters={{
            type: activeFilter,
            accountId: accountFilter || undefined,
            categoryId: categoryFilter || undefined,
            query: rawQuery || undefined,
          }}
        />

        {hasMore && nextCursor ? (
          <div className="flex justify-center pt-2">
            <Link
              href={buildTransactionsHref(params, { before: nextCursor })}
              className="neo-btn neo-btn-secondary px-5 py-2.5 text-sm"
            >
              Muat transaksi lebih lama →
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsShape>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <TransactionsLoader searchParams={searchParams} />
    </Suspense>
  );
}
