"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { upsertBudget } from "@/lib/actions/budgets";
import type { ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";

type ExpenseCategory = {
  id: string;
  name: string;
};

const initialState: ActionState = {};

export function BudgetForm({
  workspaceId,
  categories,
  defaultMonth,
  currency = "IDR",
  locale = "id-ID",
}: {
  workspaceId: string;
  categories: ExpenseCategory[];
  defaultMonth: string;
  currency?: string;
  locale?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    upsertBudget,
    initialState
  );
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  if (categories.length === 0) {
    return (
      <div className="neo-card bg-[#FFDE59] p-4 text-sm font-bold text-[#121212]">
        Tambahkan minimal satu kategori pengeluaran terlebih dahulu sebelum
        mengatur anggaran.
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="neo-card space-y-4 p-5">
      <div>
        <h2 className="text-base font-extrabold">Atur Anggaran Bulanan</h2>
        <p className="text-xs font-medium text-[#525252]">
          Jika kategori sudah memiliki anggaran pada bulan ini, nominal akan
          diperbarui.
        </p>
      </div>

      <input type="hidden" name="workspace_id" value={workspaceId} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="budget_category"
            className="block text-sm font-bold text-[#121212]"
          >
            Kategori pengeluaran
          </label>
          <select
            id="budget_category"
            name="category_id"
            required
            defaultValue={categories[0]?.id}
            className="neo-input text-sm"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="budget_period"
            className="block text-sm font-bold text-[#121212]"
          >
            Periode bulan
          </label>
          <input
            id="budget_period"
            name="period"
            type="month"
            required
            defaultValue={defaultMonth}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="budget_amount"
            className="block text-sm font-bold text-[#121212]"
          >
            Batas anggaran
          </label>
          <CurrencyInput
            key={resetKey}
            id="budget_amount"
            name="amount"
            required
            currency={currency}
            locale={locale}
            placeholder="1.500.000"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        {isPending ? "Menyimpan..." : "Simpan Anggaran"}
      </button>
    </form>
  );
}
