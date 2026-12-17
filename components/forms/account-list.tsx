"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Archive, CreditCard, RotateCcw, Wallet } from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { isCreditAccountType } from "@/lib/bills";
import { formatCurrency } from "@/lib/money";
import { computePendingAccountBalanceDeltas } from "@/lib/optimistic/merge";

export type AccountListItem = {
  id: string;
  name: string;
  type: string;
  currency: string;
  initial_balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
  is_archived: boolean;
  balance: number;
};

const TYPE_LABELS: Record<string, string> = {
  cash: "Tunai / Kas",
  bank: "Rekening Bank",
  ewallet: "E-Wallet",
  paylater: "PayLater",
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
  const { mutations, enqueue } = useOptimisticStore();

  const optimisticAccounts = useMemo(() => {
    const balanceDeltas = computePendingAccountBalanceDeltas(mutations);
    const map = new Map<string, AccountListItem>();

    for (const acc of accounts) {
      map.set(acc.id, {
        ...acc,
        balance: acc.balance + (balanceDeltas.get(acc.id) ?? 0),
      });
    }

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "account:create") {
        if (!map.has(p.data.id)) {
          map.set(p.data.id, {
            id: p.data.id,
            name: p.data.name,
            type: p.data.type,
            currency: p.data.currency,
            initial_balance: p.data.initial_balance,
            credit_limit: p.data.credit_limit,
            billing_day: p.data.billing_day,
            due_day: p.data.due_day,
            is_archived: p.data.is_archived,
            balance:
              p.data.initial_balance + (balanceDeltas.get(p.data.id) ?? 0),
          });
        }
      } else if (p.kind === "account:toggle_archive") {
        const existing = map.get(p.id);
        if (existing) {
          map.set(p.id, { ...existing, is_archived: p.is_archived });
        }
      }
    }

    return Array.from(map.values());
  }, [accounts, mutations]);

  const activeAccounts = optimisticAccounts.filter((a) => !a.is_archived);
  const archivedAccounts = optimisticAccounts.filter((a) => a.is_archived);

  function handleToggleArchive(account: AccountListItem, nextArchived: boolean) {
    enqueue({
      kind: "account:toggle_archive",
      id: account.id,
      is_archived: nextArchived,
    });
    toast({
      message: nextArchived
        ? `Akun "${account.name}" diarsipkan`
        : `Akun "${account.name}" dipulihkan`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <>
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Akun Aktif ({activeAccounts.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((account) => {
            const isCredit = isCreditAccountType(account.type);
            const usedCredit = isCredit ? Math.max(0, -account.balance) : 0;
            const remainingLimit =
              isCredit && account.credit_limit !== null
                ? Math.max(0, account.credit_limit - usedCredit)
                : null;
            const limitPct =
              isCredit &&
              account.credit_limit !== null &&
              account.credit_limit > 0
                ? Math.min(100, Math.round((usedCredit / account.credit_limit) * 100))
                : 0;

            return (
              <div
                key={account.id}
                className="neo-card flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] ${
                          isCredit ? "bg-[#FB923C]" : "bg-[#FFDE59]"
                        }`}
                      >
                        {isCredit ? (
                          <CreditCard className="h-4 w-4" strokeWidth={2.5} />
                        ) : (
                          <Wallet className="h-4 w-4" strokeWidth={2.5} />
                        )}
                      </span>
                      <span className="font-extrabold">{account.name}</span>
                    </div>
                    <NeoBadge variant={isCredit ? "warning" : "neutral"}>
                      {TYPE_LABELS[account.type] ?? account.type}
                    </NeoBadge>
                  </div>

                  {isCredit ? (
                    <div className="mt-4 space-y-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                          Tagihan Terpakai
                        </p>
                        <p
                          className={`font-money text-2xl font-bold tracking-tight ${
                            usedCredit > 0 ? "text-[#DC2626]" : "text-[#121212]"
                          }`}
                        >
                          {formatCurrency(usedCredit, account.currency, locale)}
                        </p>
                      </div>

                      {account.credit_limit !== null && remainingLimit !== null ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold text-[#525252]">
                            <span>
                              Sisa limit:{" "}
                              <span className="font-money text-[#121212]">
                                {formatCurrency(
                                  remainingLimit,
                                  account.currency,
                                  locale
                                )}
                              </span>
                            </span>
                            <span>{limitPct}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full border border-[#121212] bg-[#FAF9F6]">
                            <div
                              className={`h-full ${
                                limitPct >= 85
                                  ? "bg-[#FF6B6B]"
                                  : limitPct >= 60
                                    ? "bg-[#FFDE59]"
                                    : "bg-[#4ADE80]"
                              }`}
                              style={{ width: `${limitPct}%` }}
                            />
                          </div>
                        </div>
                      ) : null}

                      {account.due_day || account.billing_day ? (
                        <p className="text-xs font-medium text-[#525252]">
                          {account.billing_day
                            ? `Cetak tgl ${account.billing_day}`
                            : null}
                          {account.billing_day && account.due_day ? " · " : null}
                          {account.due_day
                            ? `Jatuh tempo tgl ${account.due_day}`
                            : null}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <>
                      <p className="font-money mt-4 text-2xl font-bold tracking-tight">
                        {formatCurrency(
                          account.balance,
                          account.currency,
                          locale
                        )}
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
                    </>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t-2 border-[#121212]/15 pt-3">
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(account, true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525252] hover:text-[#121212]"
                  >
                    <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Arsipkan
                  </button>
                  {isCredit ? (
                    <Link
                      href={`/bills?account=${account.id}`}
                      className="text-xs font-extrabold underline hover:text-[#525252]"
                    >
                      Lihat Tagihan →
                    </Link>
                  ) : null}
                </div>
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
