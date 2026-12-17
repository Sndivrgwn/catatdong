"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency } from "@/lib/money";
import { generateClientUuid } from "@/lib/optimistic/storage";

type ExpenseCategory = {
  id: string;
  name: string;
  color?: string | null;
};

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
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const categoryId = String(formData.get("category_id") ?? "").trim();
    const periodYm = String(formData.get("period") ?? "").trim();
    const rawAmount = String(formData.get("amount") ?? "").trim();
    const amount = Number(rawAmount);

    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) {
      setError("Kategori wajib dipilih.");
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(periodYm)) {
      setError("Periode bulan tidak valid.");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Nominal anggaran tidak valid.");
      return;
    }

    enqueue({
      kind: "budget:upsert",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        category_id: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color ?? "#FB923C",
        period: `${periodYm}-01`,
        amount,
      },
    });

    setError(null);
    formRef.current?.reset();
    setResetKey((k) => k + 1);

    toast({
      message: `Anggaran "${cat.name}" (${formatCurrency(amount, currency, locale)}) disimpan`,
      variant: "success",
      duration: 2400,
    });
  }

  if (categories.length === 0) {
    return (
      <div className="neo-card bg-[#FFDE59] p-4 text-sm font-bold text-[#121212]">
        Tambahkan minimal satu kategori pengeluaran terlebih dahulu sebelum
        mengatur anggaran.
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="neo-card space-y-4 p-5"
    >
      <div>
        <h2 className="text-base font-extrabold">Atur Anggaran Bulanan</h2>
        <p className="text-xs font-medium text-[#525252]">
          Jika kategori sudah memiliki anggaran pada bulan ini, nominal akan
          diperbarui.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {error}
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
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        Simpan Anggaran
      </button>
    </form>
  );
}
