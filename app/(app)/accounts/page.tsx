import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { AccountForm } from "@/components/forms/account-form";
import {
  AccountList,
  type AccountListItem,
} from "@/components/forms/account-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { requireAuthContext } from "@/lib/queries/session";

async function AccountsContent() {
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

  const [{ data: accounts }, { data: balances }] = await Promise.all([
    supabase
      .from("accounts")
      .select(
        "id, name, type, currency, initial_balance, credit_limit, billing_day, due_day, is_archived"
      )
      .eq("workspace_id", activeWorkspace.id)
      .order("is_archived", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("account_balances")
      .select("account_id, balance")
      .eq("workspace_id", activeWorkspace.id),
  ]);

  const balanceMap = new Map(
    (balances ?? []).map((b) => [b.account_id, Number(b.balance ?? 0)])
  );

  const accountItems: AccountListItem[] = (accounts ?? []).map((account) => ({
    id: account.id,
    name: account.name,
    type: account.type,
    currency: account.currency,
    initial_balance: Number(account.initial_balance),
    credit_limit:
      account.credit_limit !== null ? Number(account.credit_limit) : null,
    billing_day: account.billing_day,
    due_day: account.due_day,
    is_archived: account.is_archived,
    balance: balanceMap.get(account.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Akun & Dompet
        </h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Kelola dompet tunai, rekening bank, e-wallet, kartu kredit, hingga akun
          PayLater.
        </p>
      </div>

      <AccountForm
        workspaceId={activeWorkspace.id}
        defaultCurrency={defaultCurrency}
      />

      <AccountList accounts={accountItems} locale={locale} />
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <AccountsContent />
    </Suspense>
  );
}
