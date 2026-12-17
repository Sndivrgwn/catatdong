"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { isCreditAccountType } from "@/lib/bills";
import { generateClientUuid } from "@/lib/optimistic/storage";
import type { OptimisticAccountRecord } from "@/lib/optimistic/types";

const ACCOUNT_TYPE_OPTIONS = [
  { value: "cash", label: "Tunai / Kas" },
  { value: "bank", label: "Rekening Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "paylater", label: "PayLater" },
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
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();

  const [currency, setCurrency] = useState(defaultCurrency);
  const [accountType, setAccountType] =
    useState<OptimisticAccountRecord["type"]>("bank");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const isCredit = isCreditAccountType(accountType);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const name = String(formData.get("name") ?? "").trim();
    if (!name) {
      setError("Nama akun wajib diisi.");
      return;
    }

    const type = accountType;
    const rawBalance = String(formData.get("initial_balance") ?? "").trim();
    const initialBalance = rawBalance === "" ? 0 : Number(rawBalance);
    if (!Number.isFinite(initialBalance)) {
      setError("Saldo awal harus berupa angka valid.");
      return;
    }

    let creditLimit: number | null = null;
    let billingDay: number | null = null;
    let dueDay: number | null = null;

    if (isCredit) {
      const rawLimit = String(formData.get("credit_limit") ?? "").trim();
      if (rawLimit !== "") {
        const parsedLimit = Number(rawLimit);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
          setError("Limit kredit harus berupa angka valid (>= 0).");
          return;
        }
        creditLimit = parsedLimit;
      }

      const rawBillingDay = String(formData.get("billing_day") ?? "").trim();
      if (rawBillingDay !== "") {
        const parsedDay = Number(rawBillingDay);
        if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
          setError("Tanggal cetak tagihan harus antara 1 sampai 31.");
          return;
        }
        billingDay = parsedDay;
      }

      const rawDueDay = String(formData.get("due_day") ?? "").trim();
      if (rawDueDay !== "") {
        const parsedDay = Number(rawDueDay);
        if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
          setError("Tanggal jatuh tempo harus antara 1 sampai 31.");
          return;
        }
        dueDay = parsedDay;
      }
    }

    enqueue({
      kind: "account:create",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        name,
        type,
        currency,
        initial_balance: initialBalance,
        credit_limit: creditLimit,
        billing_day: billingDay,
        due_day: dueDay,
        is_archived: false,
      },
    });

    setError(null);
    formRef.current?.reset();
    setCurrency(defaultCurrency);
    setAccountType("bank");
    setResetKey((k) => k + 1);

    toast({
      message: `Akun "${name}" ditambahkan`,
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
      <h2 className="text-base font-extrabold">Tambah Akun / Dompet</h2>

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
            placeholder={
              isCredit
                ? "Mis. SPayLater, Kredivo, CC BCA"
                : "Mis. BCA Utama, GoPay"
            }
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
            value={accountType}
            onChange={(e) =>
              setAccountType(e.target.value as OptimisticAccountRecord["type"])
            }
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
            {isCredit ? "Saldo awal (0 jika belum ada tagihan)" : "Saldo awal"}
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

      {isCredit ? (
        <div className="rounded-lg border-2 border-[#121212] bg-[#FFDE59]/35 p-4 space-y-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
              Pengaturan Tagihan{" "}
              {accountType === "paylater" ? "PayLater" : "Kartu Kredit"}
            </p>
            <p className="text-xs font-medium text-[#525252]">
              Transaksi pengeluaran dengan akun ini otomatis masuk ke menu{" "}
              <span className="font-bold text-[#121212]">Tagihan</span>.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="credit_limit"
                className="block text-xs font-bold text-[#121212]"
              >
                Limit kredit (opsional)
              </label>
              <CurrencyInput
                key={`limit-${resetKey}`}
                id="credit_limit"
                name="credit_limit"
                currency={currency}
                placeholder="Mis. 5.000.000"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="billing_day"
                className="block text-xs font-bold text-[#121212]"
              >
                Tgl cetak tagihan (1–31)
              </label>
              <input
                id="billing_day"
                name="billing_day"
                type="number"
                min={1}
                max={31}
                placeholder="Mis. 25"
                className="neo-input text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="due_day"
                className="block text-xs font-bold text-[#121212]"
              >
                Tgl jatuh tempo (1–31)
              </label>
              <input
                id="due_day"
                name="due_day"
                type="number"
                min={1}
                max={31}
                placeholder="Mis. 5"
                className="neo-input text-sm"
              />
            </div>
          </div>
        </div>
      ) : null}

      <button
        type="submit"
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        Simpan Akun
      </button>
    </form>
  );
}
