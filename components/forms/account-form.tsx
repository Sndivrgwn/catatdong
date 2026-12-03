"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createAccount, type ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";

const initialState: ActionState = {};

const ACCOUNT_TYPE_OPTIONS = [
  { value: "cash", label: "Tunai / Kas" },
  { value: "bank", label: "Rekening Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "credit_card", label: "Kartu Kredit" },
  { value: "investment", label: "Investasi" },
  { value: "other", label: "Lainnya" },
] as const;

export function AccountForm({
  workspaceId,
  defaultCurrency = "IDR",
}: {
  workspaceId: string;
  defaultCurrency?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createAccount,
    initialState
  );
  const [currency, setCurrency] = useState(defaultCurrency);
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setCurrency(defaultCurrency);
      setResetKey((k) => k + 1);
    }
  }, [state, defaultCurrency]);

  return (
    <form ref={formRef} action={formAction} className="neo-card space-y-4 p-5">
      <h2 className="text-base font-extrabold">Tambah Akun / Dompet</h2>
      <input type="hidden" name="workspace_id" value={workspaceId} />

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
            htmlFor="account_name"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama akun
          </label>
          <input
            id="account_name"
            name="name"
            type="text"
            required
            maxLength={60}
            placeholder="Mis. BCA Utama, GoPay"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="account_type"
            className="block text-sm font-bold text-[#121212]"
          >
            Tipe akun
          </label>
          <select
            id="account_type"
            name="type"
            defaultValue="bank"
            className="neo-input text-sm"
          >
            {ACCOUNT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="account_currency"
            className="block text-sm font-bold text-[#121212]"
          >
            Mata uang
          </label>
          <select
            id="account_currency"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="neo-input text-sm"
          >
            <option value="IDR">IDR — Rupiah</option>
            <option value="USD">USD — US Dollar</option>
            <option value="SGD">SGD — Singapore Dollar</option>
            <option value="EUR">EUR — Euro</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="initial_balance"
            className="block text-sm font-bold text-[#121212]"
          >
            Saldo awal
          </label>
          <CurrencyInput
            key={resetKey}
            id="initial_balance"
            name="initial_balance"
            currency={currency}
            placeholder="0"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        {isPending ? "Menyimpan..." : "Simpan Akun"}
      </button>
    </form>
  );
}
