"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createRecurringRule } from "@/lib/actions/recurring";
import type { ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";
import { getTodayIsoDate } from "@/lib/money";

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

const initialState: ActionState = {};

export function RecurringForm({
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
  const [state, formAction, isPending] = useActionState(
    createRecurringRule,
    initialState
  );
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const filteredCategories = categories.filter((c) => c.type === txType);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  if (accounts.length === 0) {
    return (
      <div className="neo-card bg-[#FFDE59] p-4 text-sm font-bold text-[#121212]">
        Tambahkan minimal satu akun/dompet terlebih dahulu sebelum membuat
        jadwal transaksi berulang.
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="neo-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold">
            Tambah Transaksi Berulang
          </h2>
          <p className="text-xs font-medium text-[#525252]">
            Cocok untuk tagihan rutin (kos, internet, langganan) atau gaji
            bulanan.
          </p>
        </div>

        <div className="inline-flex gap-1.5">
          <button
            type="button"
            onClick={() => setTxType("expense")}
            className={`rounded-md border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
              txType === "expense"
                ? "bg-[#FF6B6B] shadow-[2px_2px_0px_0px_#121212]"
                : "bg-white hover:bg-[#FAF9F6]"
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setTxType("income")}
            className={`rounded-md border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
              txType === "income"
                ? "bg-[#4ADE80] shadow-[2px_2px_0px_0px_#121212]"
                : "bg-white hover:bg-[#FAF9F6]"
            }`}
          >
            Pemasukan
          </button>
        </div>
      </div>

      <input type="hidden" name="workspace_id" value={workspaceId} />
      <input type="hidden" name="type" value={txType} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="rec_amount"
            className="block text-sm font-bold text-[#121212]"
          >
            Nominal
          </label>
          <CurrencyInput
            key={resetKey}
            id="rec_amount"
            name="amount"
            required
            currency={selectedAccount?.currency ?? "IDR"}
            locale={locale}
            placeholder="350.000"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="rec_account"
            className="block text-sm font-bold text-[#121212]"
          >
            Akun / Dompet
          </label>
          <select
            id="rec_account"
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

        <div className="space-y-1.5">
          <label
            htmlFor="rec_category"
            className="block text-sm font-bold text-[#121212]"
          >
            Kategori
          </label>
          <select
            id="rec_category"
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

        <div className="space-y-1.5">
          <label
            htmlFor="rec_frequency"
            className="block text-sm font-bold text-[#121212]"
          >
            Frekuensi
          </label>
          <select
            id="rec_frequency"
            name="frequency"
            defaultValue="monthly"
            className="neo-input text-sm"
          >
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
            <option value="yearly">Tahunan</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="rec_interval"
            className="block text-sm font-bold text-[#121212]"
          >
            Setiap (interval)
          </label>
          <input
            id="rec_interval"
            name="interval_count"
            type="number"
            min={1}
            max={365}
            defaultValue={1}
            required
            className="neo-input font-money text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="rec_start"
            className="block text-sm font-bold text-[#121212]"
          >
            Mulai tanggal
          </label>
          <input
            id="rec_start"
            name="start_date"
            type="date"
            required
            defaultValue={getTodayIsoDate()}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="rec_end"
            className="block text-sm font-bold text-[#121212]"
          >
            Berakhir (opsional)
          </label>
          <input
            id="rec_end"
            name="end_date"
            type="date"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="rec_note"
            className="block text-sm font-bold text-[#121212]"
          >
            Keterangan / Nama Tagihan
          </label>
          <input
            id="rec_note"
            name="note"
            type="text"
            maxLength={500}
            placeholder="Mis. WiFi Biznet, Sewa Kos, Gaji Bulanan"
            className="neo-input text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary w-full px-5 py-2.5 text-sm sm:w-auto"
      >
        {isPending ? "Menyimpan..." : "Simpan Jadwal Berulang"}
      </button>
    </form>
  );
}
