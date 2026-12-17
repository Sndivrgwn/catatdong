import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { BillForm } from "@/components/forms/bill-form";
import {
  BillsSection,
  type BillAccountSummary,
  type BillListItem,
} from "@/components/forms/bill-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { requireAuthContext } from "@/lib/queries/session";

type BillsSearchParams = {
  account?: string;
};

async function BillsLoader({
  searchParams,
}: {
  searchParams: Promise<BillsSearchParams>;
}) {
  const params = await searchParams;
  return <BillsContent initialAccountFilter={params.account ?? ""} />;
}

async function BillsContent({
  initialAccountFilter,
}: {
  initialAccountFilter: string;
}) {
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

  const [
    { data: accounts },
    { data: balances },
    { data: categories },
    { data: bills },
  ] = await Promise.all([
    supabase
      .from("accounts")
      .select(
        "id, name, type, currency, credit_limit, billing_day, due_day, is_archived"
      )
      .eq("workspace_id", activeWorkspace.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("account_balances")
      .select("account_id, balance")
      .eq("workspace_id", activeWorkspace.id),
    supabase
      .from("categories")
      .select("id, name, type, is_archived")
      .eq("workspace_id", activeWorkspace.id)
      .order("name", { ascending: true }),
    supabase
      .from("bills")
      .select(
        "id, account_id, transaction_id, category_id, title, amount, due_date, status, installment_number, installment_total, note, paid_at, paid_transaction_id"
      )
      .eq("workspace_id", activeWorkspace.id)
      .order("status", { ascending: true })
      .order("due_date", { ascending: true }),
  ]);

  const balanceMap = new Map(
    (balances ?? []).map((b) => [b.account_id, Number(b.balance ?? 0)])
  );
  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const activeAccounts: BillAccountSummary[] = (accounts ?? [])
    .filter((a) => !a.is_archived)
    .map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      currency: a.currency,
      balance: balanceMap.get(a.id) ?? 0,
      credit_limit: a.credit_limit !== null ? Number(a.credit_limit) : null,
      billing_day: a.billing_day,
      due_day: a.due_day,
    }));

  const activeCategories = (categories ?? []).filter((c) => !c.is_archived);

  const billItems: BillListItem[] = (bills ?? []).map((bill) => {
    const account = bill.account_id ? accountMap.get(bill.account_id) : null;
    const category = bill.category_id
      ? categoryMap.get(bill.category_id)
      : null;

    return {
      id: bill.id,
      account_id: bill.account_id,
      transaction_id: bill.transaction_id,
      category_id: bill.category_id,
      title: bill.title,
      amount: Number(bill.amount),
      due_date: bill.due_date,
      status: bill.status,
      installment_number: bill.installment_number,
      installment_total: bill.installment_total,
      note: bill.note,
      paid_at: bill.paid_at,
      paid_transaction_id: bill.paid_transaction_id,
      accountName: account?.name ?? null,
      accountType: account?.type ?? null,
      categoryName: category?.name ?? null,
      currency: account?.currency ?? defaultCurrency,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Tagihan</h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Pantau dan lunasi tagihan PayLater, kartu kredit, cicilan, dan tagihan
          sekali bayar dalam satu tempat.
        </p>
      </div>

      <BillsSection
        workspaceId={activeWorkspace.id}
        initialBills={billItems}
        accounts={activeAccounts}
        defaultCurrency={defaultCurrency}
        locale={locale}
        initialAccountFilter={initialAccountFilter}
        formSlot={
          <BillForm
            workspaceId={activeWorkspace.id}
            categories={activeCategories}
            defaultCurrency={defaultCurrency}
            locale={locale}
          />
        }
      />
    </div>
  );
}

export default function BillsPage({
  searchParams,
}: {
  searchParams: Promise<BillsSearchParams>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <BillsLoader searchParams={searchParams} />
    </Suspense>
  );
}
