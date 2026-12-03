"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { updateTransaction } from "@/lib/actions/transactions";
import type { ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";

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

const initialState: ActionState = {};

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
  const [state, formAction, isPending] = useActionState(
    updateTransaction,
    initialState
  );
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    transaction.type
  );
  const [accountId, setAccountId] = useState(transaction.account_id);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const filteredCategories = categories.filter((c) => c.type === txType);

  return (
    <form action={formAction} className="neo-card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Edit Transaksi</h2>
        <div className="inline-flex gap-1.5">
          {(
            [
              { value: "expense", label: "Pengeluaran", activeBg: "bg-[#FF6B6B]" },
              { value: "income", label: "Pemasukan", activeBg: "bg-[#4ADE80]" },
              { value: "transfer", label: "Transfer", activeBg: "bg-[#60A5FA]" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setTxType(tab.value)}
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

      <input type="hidden" name="id" value={transaction.id} />
      <input
        type="hidden"
        name="workspace_id"
        value={transaction.workspace_id}
      />
      <input type="hidden" name="type" value={txType} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.error}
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
          disabled={isPending}
          className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
        >
          {isPending ? "Menyimpan..." : "Simpan Perubahan"}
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
