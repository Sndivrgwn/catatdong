"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import {
  buildBillsForCreditTransaction,
  computeFirstDueDate,
  isCreditAccountType,
  splitInstallmentAmounts,
} from "@/lib/bills";
import { generateClientUuid } from "@/lib/optimistic/storage";
import {
  formatCurrency,
  formatNumericDisplay,
  getTodayIsoDate,
  sanitizeMoneyInput,
} from "@/lib/money";

export type QuickAddAccount = {
  id: string;
  name: string;
  type?: string;
  currency: string;
  billing_day?: number | null;
  due_day?: number | null;
};

export type QuickAddCategory = {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string | null;
};

export function openQuickAddModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("catatdong:open-quick-add"));
  }
}

export function QuickAddModal({
  workspaceId,
  accounts,
  categories,
  locale = "id-ID",
}: {
  workspaceId: string | null;
  accounts: QuickAddAccount[];
  categories: QuickAddCategory[];
  locale?: string;
}) {
  const { enqueue, mutations } = useOptimisticStore();
  const { toast } = useToast();

  // Merge newly created optimistic accounts/categories so they're usable immediately
  const liveAccounts = useMemo(() => {
    const map = new Map(accounts.map((a) => [a.id, a]));
    for (const m of mutations) {
      if (m.payload.kind === "account:create" && !m.payload.data.is_archived) {
        map.set(m.payload.data.id, {
          id: m.payload.data.id,
          name: m.payload.data.name,
          type: m.payload.data.type,
          currency: m.payload.data.currency,
          billing_day: m.payload.data.billing_day,
          due_day: m.payload.data.due_day,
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

  const [open, setOpen] = useState(false);
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );
  const [accountId, setAccountId] = useState(liveAccounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(liveAccounts[1]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [rawAmount, setRawAmount] = useState("");
  const [txDate, setTxDate] = useState(getTodayIsoDate());
  const [payee, setPayee] = useState("");
  const [note, setNote] = useState("");
  const [installmentTotal, setInstallmentTotal] = useState(1);
  const [customDueDate, setCustomDueDate] = useState("");
  const [showAllCats, setShowAllCats] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);

  const effectiveAccountId =
    liveAccounts.some((a) => a.id === accountId)
      ? accountId
      : liveAccounts[0]?.id ?? "";

  const selectedAccount =
    liveAccounts.find((a) => a.id === effectiveAccountId) ?? liveAccounts[0];
  const currency = selectedAccount?.currency ?? "IDR";
  const allowDecimals = currency !== "IDR";
  const isCreditExpense =
    txType === "expense" && isCreditAccountType(selectedAccount?.type);
  const suggestedDueDate = isCreditExpense
    ? computeFirstDueDate(
        txDate,
        selectedAccount?.billing_day,
        selectedAccount?.due_day
      )
    : "";
  const effectiveDueDate = customDueDate || suggestedDueDate;
  const numericPreviewAmount = Number(rawAmount);
  const perInstallmentPreview =
    isCreditExpense &&
    installmentTotal > 1 &&
    Number.isFinite(numericPreviewAmount) &&
    numericPreviewAmount > 0
      ? splitInstallmentAmounts(numericPreviewAmount, installmentTotal, currency)[0]
      : null;

  const filteredCategories = liveCategories.filter((c) => c.type === txType);
  const visibleCategories = showAllCats
    ? filteredCategories
    : filteredCategories.slice(0, 8);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("quick") === "1") {
      url.searchParams.delete("quick");
      window.history.replaceState({}, "", url.pathname + url.search);
      queueMicrotask(() => setOpen(true));
    }

    const handleOpen = () => {
      setFormError(null);
      setOpen(true);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (
        (e.key === "n" || e.key === "N") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setFormError(null);
        setOpen(true);
      }
    };

    window.addEventListener("catatdong:open-quick-add", handleOpen);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("catatdong:open-quick-add", handleOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => amountInputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!workspaceId) return;

    const numericAmount = Number(rawAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Nominal harus lebih dari 0.");
      amountInputRef.current?.focus();
      return;
    }

    if (!effectiveAccountId || !selectedAccount) {
      setFormError("Pilih akun/dompet terlebih dahulu.");
      return;
    }

    let resolvedToAccountId: string | null = null;
    let toAccountName: string | null = null;
    if (txType === "transfer") {
      const targetAcc = liveAccounts.find(
        (a) => a.id === toAccountId && a.id !== effectiveAccountId
      );
      if (!targetAcc) {
        setFormError("Pilih akun tujuan transfer yang berbeda dari akun asal.");
        return;
      }
      if (targetAcc.currency !== selectedAccount.currency) {
        setFormError("Transfer antar mata uang berbeda belum didukung.");
        return;
      }
      resolvedToAccountId = targetAcc.id;
      toAccountName = targetAcc.name;
    }

    const selectedCategory =
      txType !== "transfer" && categoryId
        ? liveCategories.find((c) => c.id === categoryId) ?? null
        : null;

    const cleanPayee = payee.trim() || null;
    const cleanNote = note.trim() || null;
    const finalDate = /^\d{4}-\d{2}-\d{2}$/.test(txDate)
      ? txDate
      : getTodayIsoDate();

    const txId = generateClientUuid();
    const bills = isCreditExpense
      ? buildBillsForCreditTransaction({
          workspaceId,
          transactionId: txId,
          accountId: effectiveAccountId,
          accountName: selectedAccount.name,
          accountType: selectedAccount.type ?? "paylater",
          currency: selectedAccount.currency,
          categoryId: selectedCategory?.id ?? null,
          categoryName: selectedCategory?.name ?? null,
          title:
            cleanPayee ||
            cleanNote ||
            selectedCategory?.name ||
            `Tagihan ${selectedAccount.name}`,
          totalAmount: numericAmount,
          firstDueDate: effectiveDueDate || computeFirstDueDate(finalDate),
          installmentTotal,
          note: cleanNote,
        })
      : undefined;

    // Enqueue synchronously into durable outbox -> UI updates in <1ms!
    enqueue({
      kind: "transaction:create",
      data: {
        id: txId,
        workspace_id: workspaceId,
        type: txType,
        account_id: effectiveAccountId,
        to_account_id: resolvedToAccountId,
        category_id: selectedCategory?.id ?? null,
        amount: numericAmount,
        transaction_date: finalDate,
        payee: cleanPayee,
        note: cleanNote,
        accountName: selectedAccount.name,
        toAccountName,
        categoryName: selectedCategory?.name ?? null,
        categoryColor: selectedCategory?.color ?? null,
        currency: selectedAccount.currency,
      },
      bills,
    });

    // Reset & close immediately
    setFormError(null);
    setRawAmount("");
    setCategoryId("");
    setPayee("");
    setNote("");
    setInstallmentTotal(1);
    setCustomDueDate("");
    setTxDate(getTodayIsoDate());
    setOpen(false);

    const label =
      txType === "transfer"
        ? `Transfer ${formatCurrency(numericAmount, currency, locale)}`
        : `${txType === "income" ? "+" : "-"}${formatCurrency(numericAmount, currency, locale)}${selectedCategory ? ` · ${selectedCategory.name}` : ""}`;

    toast({
      message: isCreditExpense
        ? `${label} masuk ke Tagihan${installmentTotal > 1 ? ` (${installmentTotal}x)` : ""}`
        : `${label} tercatat`,
      variant: "success",
      duration: 2600,
    });
  }

  if (!open || !workspaceId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Catat transaksi cepat"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-xl border-2 border-[#121212] bg-[#FAF9F6] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[6px_6px_0px_0px_#121212] sm:rounded-lg sm:pb-5">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#121212]/25 sm:hidden" />

        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">
              Catat Transaksi
            </h2>
            <p className="text-xs font-medium text-[#525252]">
              Tekan{" "}
              <kbd className="rounded border border-[#121212] bg-white px-1 font-mono text-[10px]">
                N
              </kbd>{" "}
              kapan saja · tersimpan instan & aman meski langsung keluar
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59]"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {liveAccounts.length === 0 ? (
          <p className="rounded-md border-2 border-[#121212] bg-[#FFDE59] p-4 text-sm font-bold">
            Tambahkan akun/dompet terlebih dahulu di menu Akun.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Segmented Tabs */}
            <div className="grid grid-cols-3 gap-2">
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
              ).map((tab) => {
                const active = txType === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => {
                      setTxType(tab.value);
                      setCategoryId("");
                      setFormError(null);
                    }}
                    className={`rounded-md border-2 border-[#121212] py-2 text-xs font-bold transition-all sm:text-sm ${
                      active
                        ? `${tab.activeBg} shadow-[3px_3px_0px_0px_#121212]`
                        : "bg-white hover:bg-[#f4f2ec]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#121212]"
              >
                {formError}
              </div>
            ) : null}

            {/* Giant Monospace Amount Input */}
            <div className="rounded-lg border-2 border-[#121212] bg-white px-4 py-3 shadow-[3px_3px_0px_0px_#121212]">
              <label
                htmlFor="quick_amount"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#525252]"
              >
                Nominal ({currency})
              </label>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-money text-lg font-bold text-[#525252]">
                  {currency === "IDR" ? "Rp" : currency}
                </span>
                <input
                  ref={amountInputRef}
                  id="quick_amount"
                  type="text"
                  inputMode={allowDecimals ? "decimal" : "numeric"}
                  required
                  placeholder="0"
                  value={formatNumericDisplay(rawAmount, locale)}
                  onChange={(e) => {
                    setFormError(null);
                    setRawAmount(
                      sanitizeMoneyInput(e.target.value, allowDecimals)
                    );
                  }}
                  className="font-money w-full bg-transparent text-3xl font-bold text-[#121212] outline-none placeholder:text-zinc-300 sm:text-4xl"
                />
              </div>
            </div>

            {/* Horizontal Account Pills */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525252]">
                {txType === "transfer" ? "Dari Akun" : "Akun / Dompet"}
              </p>
              <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {liveAccounts.map((acc) => {
                  const selected = effectiveAccountId === acc.id;
                  const isCreditAcc = isCreditAccountType(acc.type);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setAccountId(acc.id);
                        setCustomDueDate("");
                      }}
                      className={`shrink-0 rounded-full border-2 border-[#121212] px-3.5 py-1.5 text-xs font-bold transition-all ${
                        selected
                          ? isCreditAcc
                            ? "bg-[#FB923C] shadow-[2px_2px_0px_0px_#121212]"
                            : "bg-[#FFDE59] shadow-[2px_2px_0px_0px_#121212]"
                          : "bg-white hover:bg-[#f4f2ec]"
                      }`}
                    >
                      {acc.name}
                      {acc.type === "paylater" ? " · PayLater" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PayLater / Credit Card Billing Options */}
            {isCreditExpense ? (
              <div className="rounded-lg border-2 border-[#121212] bg-[#FFDE59]/35 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#121212]">
                    Skema Tagihan ({selectedAccount?.name})
                  </p>
                  <div className="flex gap-1">
                    {[1, 3, 6, 12].map((tenor) => (
                      <button
                        key={tenor}
                        type="button"
                        onClick={() => setInstallmentTotal(tenor)}
                        className={`rounded border-2 border-[#121212] px-2 py-0.5 text-[11px] font-bold ${
                          installmentTotal === tenor
                            ? "bg-[#FFDE59] shadow-[1px_1px_0px_0px_#121212]"
                            : "bg-white"
                        }`}
                      >
                        {tenor === 1 ? "1x" : `${tenor}x`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#525252]">
                      Tenor (bulan)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={36}
                      value={installmentTotal}
                      onChange={(e) =>
                        setInstallmentTotal(
                          Math.max(1, Math.min(36, Number(e.target.value) || 1))
                        )
                      }
                      className="neo-input mt-0.5 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#525252]">
                      Jatuh tempo
                    </label>
                    <input
                      type="date"
                      value={effectiveDueDate}
                      onChange={(e) => setCustomDueDate(e.target.value)}
                      className="neo-input mt-0.5 py-1 text-xs"
                    />
                  </div>
                </div>
                {perInstallmentPreview ? (
                  <p className="text-[11px] font-bold text-[#121212]">
                    Estimasi cicilan:{" "}
                    <span className="font-money">
                      {formatCurrency(perInstallmentPreview, currency, locale)}
                    </span>
                    /bulan × {installmentTotal}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Destination Account OR Category Grid */}
            {txType === "transfer" ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525252]">
                  Ke Akun Tujuan
                </p>
                <div className="flex flex-wrap gap-2">
                  {liveAccounts
                    .filter((a) => a.id !== effectiveAccountId)
                    .map((acc) => {
                      const selected = toAccountId === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setToAccountId(acc.id)}
                          className={`rounded-full border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
                            selected
                              ? "bg-[#60A5FA] shadow-[2px_2px_0px_0px_#121212]"
                              : "bg-white hover:bg-[#f4f2ec]"
                          }`}
                        >
                          {acc.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#525252]">
                    Kategori
                  </p>
                  {filteredCategories.length > 8 ? (
                    <button
                      type="button"
                      onClick={() => setShowAllCats((v) => !v)}
                      className="text-xs font-bold underline"
                    >
                      {showAllCats ? "Lebih sedikit" : "Lainnya"}
                    </button>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {visibleCategories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(selected ? "" : cat.id)}
                        className={`flex items-center gap-2 truncate rounded-md border-2 border-[#121212] px-2.5 py-2 text-left text-xs font-bold transition-all ${
                          selected
                            ? "bg-[#FFDE59] shadow-[2px_2px_0px_0px_#121212]"
                            : "bg-white hover:bg-[#f4f2ec]"
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-[#121212]"
                          style={{
                            backgroundColor:
                              cat.color ??
                              (txType === "income" ? "#4ADE80" : "#FF6B6B"),
                          }}
                        />
                        <span className="truncate">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Collapsible Optional Details */}
            <div>
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] hover:text-[#121212]"
              >
                {showDetails ? (
                  <ChevronUp className="h-4 w-4" strokeWidth={2.5} />
                ) : (
                  <ChevronDown className="h-4 w-4" strokeWidth={2.5} />
                )}
                Detail tambahan (tanggal, penerima, catatan)
              </button>

              <div
                className={`mt-2 grid gap-2.5 sm:grid-cols-3 ${
                  showDetails ? "grid" : "hidden"
                }`}
              >
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => {
                    setTxDate(e.target.value);
                    setCustomDueDate("");
                  }}
                  className="neo-input text-xs"
                />
                <input
                  type="text"
                  maxLength={100}
                  value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  placeholder="Toko / Penerima"
                  className="neo-input text-xs"
                />
                <input
                  type="text"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan singkat"
                  className="neo-input text-xs"
                />
              </div>
            </div>

            <div className="sticky bottom-0 -mx-5 border-t-2 border-[#121212]/15 bg-[#FAF9F6] px-5 pt-3">
              <button
                type="submit"
                className="neo-btn neo-btn-primary h-12 w-full text-sm uppercase tracking-wide"
              >
                SIMPAN TRANSAKSI
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
