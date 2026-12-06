"use client";

import { useOptimistic, useTransition } from "react";
import { Archive, RotateCcw, Wallet } from "lucide-react";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { toggleArchiveAccount } from "@/lib/actions/accounts";
import { formatCurrency } from "@/lib/money";

export type AccountListItem = {
  id: string;
  name: string;
  type: string;
  currency: string;
  initial_balance: number;
  is_archived: boolean;
  balance: number;
};

const TYPE_LABELS: Record<string, string> = {
  cash: "Tunai / Kas",
  bank: "Rekening Bank",
  ewallet: "E-Wallet",
  credit_card: "Kartu Kredit",
  investment: "Investasi",
  other: "Lainnya",
};

export function AccountList({
  accounts,
  locale,
}: {
  accounts: AccountListItem[];
  locale: string;
}) {
  const { toast } = useToast();
  const [, startTransition] = useTransition();

  const [optimisticAccounts, applyOptimisticArchive] = useOptimistic(
    accounts,
    (current, update: { id: string; is_archived: boolean }) =>
      current.map((acc) =>
        acc.id === update.id ? { ...acc, is_archived: update.is_archived } : acc
      )
  );

  const activeAccounts = optimisticAccounts.filter((a) => !a.is_archived);
  const archivedAccounts = optimisticAccounts.filter((a) => a.is_archived);

  function handleToggleArchive(account: AccountListItem, nextArchived: boolean) {
    startTransition(async () => {
      applyOptimisticArchive({ id: account.id, is_archived: nextArchived });
      const res = await toggleArchiveAccount(account.id, nextArchived);
      if (!res.ok) {
        toast({
          message:
            res.error ??
            (nextArchived
              ? "Gagal mengarsipkan akun."
              : "Gagal memulihkan akun."),
          variant: "error",
        });
        return;
      }
      toast({
        message: nextArchived
          ? `Akun "${account.name}" diarsipkan`
          : `Akun "${account.name}" dipulihkan`,
        variant: "success",
      });
    });
  }

  return (
    <>
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Akun Aktif ({activeAccounts.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((account) => (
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
                  {formatCurrency(account.balance, account.currency, locale)}
                </p>
                <p className="mt-1 text-xs font-medium text-[#525252]">
                  Saldo awal:{" "}
                  <span className="font-money">
                    {formatCurrency(
                      account.initial_balance,
                      account.currency,
                      locale
                    )}
                  </span>
                </p>
              </div>

              <div className="mt-4 border-t-2 border-[#121212]/15 pt-3">
                <button
                  type="button"
                  onClick={() => handleToggleArchive(account, true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525252] hover:text-[#121212]"
                >
                  <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Arsipkan
                </button>
              </div>
            </div>
          ))}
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
                    {formatCurrency(account.balance, account.currency, locale)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(account, false)}
                  className="neo-btn neo-btn-secondary px-2.5 py-1 text-xs"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                  Pulihkan
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
