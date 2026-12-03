import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { Archive, RotateCcw, Wallet } from "lucide-react";
import { AccountForm } from "@/components/forms/account-form";
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { toggleArchiveAccount } from "@/lib/actions/accounts";
import { formatCurrency } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

const TYPE_LABELS: Record<string, string> = {
  cash: "Tunai / Kas",
  bank: "Rekening Bank",
  ewallet: "E-Wallet",
  credit_card: "Kartu Kredit",
  investment: "Investasi",
  other: "Lainnya",
};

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
      .select("id, name, type, currency, initial_balance, is_archived")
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

  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const archivedAccounts = (accounts ?? []).filter((a) => a.is_archived);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Akun & Dompet
        </h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Kelola dompet tunai, rekening bank, e-wallet, dan pantau saldo aktual.
        </p>
      </div>

      <AccountForm
        workspaceId={activeWorkspace.id}
        defaultCurrency={defaultCurrency}
      />

      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Akun Aktif ({activeAccounts.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((account) => {
            const balance = balanceMap.get(account.id) ?? 0;
            return (
              <div
                key={account.id}
                className="neo-card flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FFDE59]">
                        <Wallet className="h-4 w-4" strokeWidth={2.5} />
                      </span>
                      <span className="font-extrabold">{account.name}</span>
                    </div>
                    <NeoBadge variant="neutral">
                      {TYPE_LABELS[account.type] ?? account.type}
                    </NeoBadge>
                  </div>
                  <p className="font-money mt-4 text-2xl font-bold tracking-tight">
                    {formatCurrency(balance, account.currency, locale)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#525252]">
                    Saldo awal:{" "}
                    <span className="font-money">
                      {formatCurrency(
                        Number(account.initial_balance),
                        account.currency,
                        locale
                      )}
                    </span>
                  </p>
                </div>

                <form
                  action={toggleArchiveAccount}
                  className="mt-4 border-t-2 border-[#121212]/15 pt-3"
                >
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="is_archived" value="true" />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525252] hover:text-[#121212]"
                  >
                    <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Arsipkan
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      </section>

      {archivedAccounts.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
            Diarsipkan ({archivedAccounts.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archivedAccounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between rounded-lg border-2 border-dashed border-[#121212] bg-white p-4 text-sm"
              >
                <div>
                  <p className="font-bold text-[#525252]">{account.name}</p>
                  <p className="font-money text-xs text-[#525252]">
                    {formatCurrency(
                      balanceMap.get(account.id) ?? 0,
                      account.currency,
                      locale
                    )}
                  </p>
                </div>
                <form action={toggleArchiveAccount}>
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="is_archived" value="false" />
                  <button
                    type="submit"
                    className="neo-btn neo-btn-secondary px-2.5 py-1 text-xs"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                    Pulihkan
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>
      ) : null}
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
