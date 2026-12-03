"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { createTransaction } from "@/lib/actions/transactions";
import type { ActionState } from "@/lib/actions/accounts";
import {
  formatNumericDisplay,
  getTodayIsoDate,
  sanitizeMoneyInput,
} from "@/lib/money";

export type QuickAddAccount = {
  id: string;
  name: string;
  currency: string;
};

export type QuickAddCategory = {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string | null;
};

const initialState: ActionState = {};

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
  const [open, setOpen] = useState(false);
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [rawAmount, setRawAmount] = useState("");
  const [showAllCats, setShowAllCats] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [state, formAction, isPending] = useActionState(
    createTransaction,
    initialState
  );
  const amountInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const selectedAccount = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const currency = selectedAccount?.currency ?? "IDR";
  const allowDecimals = currency !== "IDR";

  const filteredCategories = categories.filter((c) => c.type === txType);
  const visibleCategories = showAllCats
    ? filteredCategories
    : filteredCategories.slice(0, 8);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("quick") === "1") {
      setOpen(true);
      url.searchParams.delete("quick");
      window.history.replaceState({}, "", url.pathname + url.search);
    }

    const handleOpen = () => setOpen(true);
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
      const timer = setTimeout(() => amountInputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setRawAmount("");
      setCategoryId("");
      setOpen(false);
    }
  }, [state]);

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
        {/* Drag handle indicator untuk mobile bottom sheet */}
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#121212]/25 sm:hidden" />

        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">
              Catat Transaksi
            </h2>
            <p className="text-xs font-medium text-[#525252]">
              Tekan <kbd className="rounded border border-[#121212] bg-white px-1 font-mono text-[10px]">N</kbd> kapan saja untuk membuka cepat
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

        {accounts.length === 0 ? (
          <p className="rounded-md border-2 border-[#121212] bg-[#FFDE59] p-4 text-sm font-bold">
            Tambahkan akun/dompet terlebih dahulu di menu Akun.
          </p>
        ) : (
          <form ref={formRef} action={formAction} className="space-y-4">
            <input type="hidden" name="workspace_id" value={workspaceId} />
            <input type="hidden" name="type" value={txType} />
            <input type="hidden" name="account_id" value={accountId || accounts[0].id} />
            {txType === "transfer" ? (
              <input type="hidden" name="to_account_id" value={toAccountId} />
            ) : (
              <input type="hidden" name="category_id" value={categoryId} />
            )}
            <input type="hidden" name="amount" value={rawAmount} />

            {/* Segmented Tabs */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "expense", label: "Pengeluaran", activeBg: "bg-[#FF6B6B]" },
                  { value: "income", label: "Pemasukan", activeBg: "bg-[#4ADE80]" },
                  { value: "transfer", label: "Transfer", activeBg: "bg-[#60A5FA]" },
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

            {state.error ? (
              <div
                role="alert"
                className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#121212]"
              >
                {state.error}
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
                  onChange={(e) =>
                    setRawAmount(
                      sanitizeMoneyInput(e.target.value, allowDecimals)
                    )
                  }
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
                {accounts.map((acc) => {
                  const selected = (accountId || accounts[0].id) === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setAccountId(acc.id)}
                      className={`shrink-0 rounded-full border-2 border-[#121212] px-3.5 py-1.5 text-xs font-bold transition-all ${
                        selected
                          ? "bg-[#FFDE59] shadow-[2px_2px_0px_0px_#121212]"
                          : "bg-white hover:bg-[#f4f2ec]"
                      }`}
                    >
                      {acc.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Destination Account OR Category Grid */}
            {txType === "transfer" ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#525252]">
                  Ke Akun Tujuan
                </p>
                <div className="flex flex-wrap gap-2">
                  {accounts
                    .filter((a) => a.id !== (accountId || accounts[0].id))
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
                        onClick={() =>
                          setCategoryId(selected ? "" : cat.id)
                        }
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
                  name="transaction_date"
                  type="date"
                  required
                  defaultValue={getTodayIsoDate()}
                  className="neo-input text-xs"
                />
                <input
                  name="payee"
                  type="text"
                  maxLength={100}
                  placeholder="Toko / Penerima"
                  className="neo-input text-xs"
                />
                <input
                  name="note"
                  type="text"
                  maxLength={500}
                  placeholder="Catatan singkat"
                  className="neo-input text-xs"
                />
              </div>
            </div>

            <div className="sticky bottom-0 -mx-5 border-t-2 border-[#121212]/15 bg-[#FAF9F6] px-5 pt-3">
              <button
                type="submit"
                disabled={isPending}
                className="neo-btn neo-btn-primary h-12 w-full text-sm uppercase tracking-wide"
              >
                {isPending ? "MENYIMPAN..." : "SIMPAN TRANSAKSI"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
