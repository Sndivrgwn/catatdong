"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { generateClientUuid } from "@/lib/optimistic/storage";

type CategoryOption = {
  id: string;
  name: string;
  type: "income" | "expense";
};

export function BillForm({
  workspaceId,
  categories,
  defaultCurrency = "IDR",
  locale = "id-ID",
}: {
  workspaceId: string;
  categories: CategoryOption[];
  defaultCurrency?: string;
  locale?: string;
}) {
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();

  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const title = String(formData.get("title") ?? "").trim();
    if (!title) {
      setError("Judul tagihan wajib diisi.");
      return;
    }

    const rawAmount = String(formData.get("amount") ?? "").trim();
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nominal tagihan harus lebih dari 0.");
      return;
    }

    const dueDate =
      String(formData.get("due_date") ?? "").trim() || getTodayIsoDate();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setError("Format tanggal jatuh tempo tidak valid.");
      return;
    }

    const rawCategory = String(formData.get("category_id") ?? "").trim();
    const category = rawCategory
      ? expenseCategories.find((c) => c.id === rawCategory) ?? null
      : null;
    const note = String(formData.get("note") ?? "").trim() || null;

    enqueue({
      kind: "bill:create",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        account_id: null,
        transaction_id: null,
        category_id: category?.id ?? null,
        title,
        amount,
        due_date: dueDate,
        status: "unpaid",
        installment_number: 1,
        installment_total: 1,
        note,
        paid_at: null,
        paid_transaction_id: null,
        accountName: null,
        accountType: null,
        categoryName: category?.name ?? null,
        currency: defaultCurrency,
      },
    });

    setError(null);
    formRef.current?.reset();
    setResetKey((k) => k + 1);

    toast({
      message: `Tagihan "${title}" (${formatCurrency(amount, defaultCurrency, locale)}) ditambahkan`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="neo-card space-y-4 p-5"
    >
      <div>
        <h2 className="text-base font-extrabold">Tambah Tagihan Manual</h2>
        <p className="text-xs font-medium text-[#525252]">
          Catat tagihan sekali bayar di luar PayLater (mis. listrik, air, kos,
          servis). Untuk tagihan PayLater/Kartu Kredit, cukup catat pengeluaran
          memakai akun tersebut.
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="bill_title"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama tagihan
          </label>
          <input
            id="bill_title"
            name="title"
            type="text"
            required
            maxLength={120}
            placeholder="Mis. Tagihan Listrik PLN, WiFi"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bill_amount"
            className="block text-sm font-bold text-[#121212]"
          >
            Nominal
          </label>
          <CurrencyInput
            key={resetKey}
            id="bill_amount"
            name="amount"
            required
            currency={defaultCurrency}
            locale={locale}
            placeholder="250.000"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bill_due_date"
            className="block text-sm font-bold text-[#121212]"
          >
            Tanggal jatuh tempo
          </label>
          <input
            id="bill_due_date"
            name="due_date"
            type="date"
            required
            defaultValue={getTodayIsoDate()}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bill_category"
            className="block text-sm font-bold text-[#121212]"
          >
            Kategori (opsional)
          </label>
          <select
            id="bill_category"
            name="category_id"
            defaultValue=""
            className="neo-input text-sm"
          >
            <option value="">Tanpa kategori</option>
            {expenseCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="bill_note"
            className="block text-sm font-bold text-[#121212]"
          >
            Catatan (opsional)
          </label>
          <input
            id="bill_note"
            name="note"
            type="text"
            maxLength={500}
            placeholder="Mis. No. pelanggan / keterangan tambahan..."
            className="neo-input text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        Simpan Tagihan
      </button>
    </form>
  );
}
