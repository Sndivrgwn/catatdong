"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";

type AccountOption = {
  id: string;
  name: string;
  currency: string;
};

type CategoryOption = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type InitialTransaction = {
  id: string;
  workspace_id: string;
  type: "income" | "expense" | "transfer";
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount: number;
  transaction_date: string;
  payee: string | null;
  note: string | null;
};

export function EditTransactionForm({
  transaction,
  accounts,
  categories,
  locale = "id-ID",
}: {
  transaction: InitialTransaction;
  accounts: AccountOption[];
  categories: CategoryOption[];
  locale?: string;
}) {
  const router = useRouter();
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();

  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    transaction.type
  );
  const [accountId, setAccountId] = useState(transaction.account_id);
  const [error, setError] = useState<string | null>(null);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const filteredCategories = categories.filter((c) => c.type === txType);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const amount = Number(String(formData.get("amount") ?? "").trim());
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
    const txDate = String(formData.get("transaction_date") ?? "").trim();
    const payee = String(formData.get("payee") ?? "").trim() || null;
    const note = String(formData.get("note") ?? "").trim() || null;

    let toAccountName: string | null = null;
    if (txType === "transfer") {
      const targetAcc = accounts.find(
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
        ? categories.find((c) => c.id === rawCategory) ?? null
        : null;

    enqueue({
      kind: "transaction:update",
      data: {
        id: transaction.id,
        workspace_id: transaction.workspace_id,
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
        currency: selectedAccount.currency,
      },
      previous: {
        type: transaction.type,
        account_id: transaction.account_id,
        to_account_id: transaction.to_account_id,
        category_id: transaction.category_id,
        amount: transaction.amount,
        transaction_date: transaction.transaction_date,
      },
    });

    toast({
      message: "Perubahan transaksi disimpan",
      variant: "success",
      duration: 2400,
    });
    router.push("/transactions");
  }

  return (
    <form onSubmit={handleSubmit} className="neo-card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Edit Transaksi</h2>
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="edit_amount"
            className="block text-sm font-bold text-[#121212]"
          >
            Nominal
          </label>
          <CurrencyInput
            id="edit_amount"
            name="amount"
            required
            defaultValue={String(transaction.amount)}
            currency={selectedAccount?.currency ?? "IDR"}
            locale={locale}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit_date"
            className="block text-sm font-bold text-[#121212]"
          >
            Tanggal
          </label>
          <input
            id="edit_date"
            name="transaction_date"
            type="date"
            required
            defaultValue={transaction.transaction_date}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit_account"
            className="block text-sm font-bold text-[#121212]"
          >
            {txType === "transfer" ? "Dari akun" : "Akun / Dompet"}
          </label>
          <select
            id="edit_account"
            name="account_id"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            required
            className="neo-input text-sm"
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.currency})
              </option>
            ))}
          </select>
        </div>

        {txType === "transfer" ? (
          <div className="space-y-1.5">
            <label
              htmlFor="edit_to_account"
              className="block text-sm font-bold text-[#121212]"
            >
              Ke akun
            </label>
            <select
              id="edit_to_account"
              name="to_account_id"
              required
              defaultValue={transaction.to_account_id ?? ""}
              className="neo-input text-sm"
            >
              <option value="" disabled>
                Pilih akun tujuan
              </option>
              {accounts
                .filter((acc) => acc.id !== accountId)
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
              htmlFor="edit_category"
              className="block text-sm font-bold text-[#121212]"
            >
              Kategori
            </label>
            <select
              id="edit_category"
              name="category_id"
              defaultValue={transaction.category_id ?? ""}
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
            htmlFor="edit_payee"
            className="block text-sm font-bold text-[#121212]"
          >
            Penerima / Sumber
          </label>
          <input
            id="edit_payee"
            name="payee"
            type="text"
            maxLength={100}
            defaultValue={transaction.payee ?? ""}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit_note"
            className="block text-sm font-bold text-[#121212]"
          >
            Catatan
          </label>
          <input
            id="edit_note"
            name="note"
            type="text"
            maxLength={500}
            defaultValue={transaction.note ?? ""}
            className="neo-input text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="submit"
          className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
        >
          Simpan Perubahan
        </button>
        <Link
          href="/transactions"
          className="neo-btn neo-btn-secondary px-5 py-2.5 text-sm"
        >
          Batal
        </Link>
      </div>
    </form>
  );
}
