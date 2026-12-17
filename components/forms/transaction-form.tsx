"use client";

import { useMemo, useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { generateClientUuid } from "@/lib/optimistic/storage";

type AccountOption = {
  id: string;
  name: string;
  currency: string;
};

type CategoryOption = {
  id: string;
  name: string;
  type: "income" | "expense";
  color?: string | null;
};

export function TransactionForm({
  workspaceId,
  accounts,
  categories,
  locale = "id-ID",
}: {
  workspaceId: string;
  accounts: AccountOption[];
  categories: CategoryOption[];
  locale?: string;
}) {
  const { enqueue, mutations } = useOptimisticStore();
  const { toast } = useToast();

  const liveAccounts = useMemo(() => {
    const map = new Map(accounts.map((a) => [a.id, a]));
    for (const m of mutations) {
      if (m.payload.kind === "account:create" && !m.payload.data.is_archived) {
        map.set(m.payload.data.id, {
          id: m.payload.data.id,
          name: m.payload.data.name,
          currency: m.payload.data.currency,
        });
      } else if (m.payload.kind === "account:toggle_archive") {
        if (m.payload.is_archived) map.delete(m.payload.id);
      }
    }
    return Array.from(map.values());
  }, [accounts, mutations]);

  const liveCategories = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c]));
    for (const m of mutations) {
      if (m.payload.kind === "category:create" && !m.payload.data.is_archived) {
        map.set(m.payload.data.id, {
          id: m.payload.data.id,
          name: m.payload.data.name,
          type: m.payload.data.type,
          color: m.payload.data.color,
        });
      } else if (m.payload.kind === "category:toggle_archive") {
        if (m.payload.is_archived) map.delete(m.payload.id);
      }
    }
    return Array.from(map.values());
  }, [categories, mutations]);

  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );
  const [accountId, setAccountId] = useState(liveAccounts[0]?.id ?? "");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const effectiveAccountId = liveAccounts.some((a) => a.id === accountId)
    ? accountId
    : liveAccounts[0]?.id ?? "";

  const selectedAccount = liveAccounts.find((a) => a.id === effectiveAccountId);
  const filteredCategories = liveCategories.filter((c) => c.type === txType);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const rawAmount = String(formData.get("amount") ?? "").trim();
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nominal harus lebih dari 0.");
      return;
    }

    if (!selectedAccount) {
      setError("Akun asal wajib dipilih.");
      return;
    }

    const rawToAccount = String(formData.get("to_account_id") ?? "").trim();
    const rawCategory = String(formData.get("category_id") ?? "").trim();
    const txDate =
      String(formData.get("transaction_date") ?? "").trim() ||
      getTodayIsoDate();
    const payee = String(formData.get("payee") ?? "").trim() || null;
    const note = String(formData.get("note") ?? "").trim() || null;

    let toAccountName: string | null = null;
    if (txType === "transfer") {
      const targetAcc = liveAccounts.find(
        (a) => a.id === rawToAccount && a.id !== selectedAccount.id
      );
      if (!targetAcc) {
        setError("Akun tujuan transfer harus dipilih dan berbeda dari akun asal.");
        return;
      }
      if (targetAcc.currency !== selectedAccount.currency) {
        setError("Transfer antar mata uang berbeda belum didukung.");
        return;
      }
      toAccountName = targetAcc.name;
    }

    const selectedCat =
      txType !== "transfer" && rawCategory
        ? liveCategories.find((c) => c.id === rawCategory) ?? null
        : null;

    enqueue({
      kind: "transaction:create",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        type: txType,
        account_id: selectedAccount.id,
        to_account_id: txType === "transfer" ? rawToAccount : null,
        category_id: selectedCat?.id ?? null,
        amount,
        transaction_date: txDate,
        payee,
        note,
        accountName: selectedAccount.name,
        toAccountName,
        categoryName: selectedCat?.name ?? null,
        categoryColor: selectedCat?.color ?? null,
        currency: selectedAccount.currency,
      },
    });

    setError(null);
    formRef.current?.reset();
    setResetKey((k) => k + 1);

    toast({
      message: `Transaksi ${formatCurrency(amount, selectedAccount.currency, locale)} tercatat`,
      variant: "success",
      duration: 2400,
    });
  }

  if (liveAccounts.length === 0) {
    return (
      <div className="neo-card bg-[#FFDE59] p-4 text-sm font-bold text-[#121212]">
        Tambahkan minimal satu akun/dompet terlebih dahulu sebelum mencatat
        transaksi.
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="neo-card space-y-4 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">Catat Transaksi Cepat</h2>
        <div className="inline-flex gap-1.5">
          {(
            [
              {
                value: "expense",
                label: "Pengeluaran",
                activeBg: "bg-[#FF6B6B]",
              },
              {
                value: "income",
                label: "Pemasukan",
                activeBg: "bg-[#4ADE80]",
              },
              {
                value: "transfer",
                label: "Transfer",
                activeBg: "bg-[#60A5FA]",
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setTxType(tab.value);
                setError(null);
              }}
              className={`rounded-md border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
                txType === tab.value
                  ? `${tab.activeBg} shadow-[2px_2px_0px_0px_#121212]`
                  : "bg-white hover:bg-[#FAF9F6]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="tx_amount"
            className="block text-sm font-bold text-[#121212]"
          >
            Nominal
          </label>
          <CurrencyInput
            key={resetKey}
            id="tx_amount"
            name="amount"
            required
            currency={selectedAccount?.currency ?? "IDR"}
            locale={locale}
            placeholder="50.000"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tx_account"
            className="block text-sm font-bold text-[#121212]"
          >
            {txType === "transfer" ? "Dari akun" : "Akun / Dompet"}
          </label>
          <select
            id="tx_account"
            name="account_id"
            value={effectiveAccountId}
            onChange={(e) => setAccountId(e.target.value)}
            required
            className="neo-input text-sm"
          >
            {liveAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.currency})
              </option>
            ))}
          </select>
        </div>

        {txType === "transfer" ? (
          <div className="space-y-1.5">
            <label
              htmlFor="tx_to_account"
              className="block text-sm font-bold text-[#121212]"
            >
              Ke akun
            </label>
            <select
              id="tx_to_account"
              name="to_account_id"
              required
              defaultValue=""
              className="neo-input text-sm"
            >
              <option value="" disabled>
                Pilih akun tujuan
              </option>
              {liveAccounts
                .filter((acc) => acc.id !== effectiveAccountId)
                .map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.currency})
                  </option>
                ))}
            </select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label
              htmlFor="tx_category"
              className="block text-sm font-bold text-[#121212]"
            >
              Kategori
            </label>
            <select
              id="tx_category"
              name="category_id"
              defaultValue=""
              className="neo-input text-sm"
            >
              <option value="">Tanpa kategori</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="tx_date"
            className="block text-sm font-bold text-[#121212]"
          >
            Tanggal
          </label>
          <input
            id="tx_date"
            name="transaction_date"
            type="date"
            required
            defaultValue={getTodayIsoDate()}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tx_payee"
            className="block text-sm font-bold text-[#121212]"
          >
            Penerima / Sumber (opsional)
          </label>
          <input
            id="tx_payee"
            name="payee"
            type="text"
            maxLength={100}
            placeholder="Mis. Warteg, Kantor"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tx_note"
            className="block text-sm font-bold text-[#121212]"
          >
            Catatan (opsional)
          </label>
          <input
            id="tx_note"
            name="note"
            type="text"
            maxLength={500}
            placeholder="Catatan singkat..."
            className="neo-input text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        Simpan Transaksi
      </button>
    </form>
  );
}
