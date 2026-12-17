"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ReceiptText,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { getDaysUntil, isCreditAccountType } from "@/lib/bills";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { computePendingAccountBalanceDeltas } from "@/lib/optimistic/merge";
import { generateClientUuid } from "@/lib/optimistic/storage";

export type BillListItem = {
  id: string;
  account_id: string | null;
  transaction_id: string | null;
  category_id: string | null;
  title: string;
  amount: number;
  due_date: string;
  status: "unpaid" | "paid";
  installment_number: number;
  installment_total: number;
  note: string | null;
  paid_at: string | null;
  paid_transaction_id: string | null;
  accountName: string | null;
  accountType: string | null;
  categoryName: string | null;
  currency: string;
};

export type BillAccountSummary = {
  id: string;
  name: string;
  type: string;
  currency: string;
  balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
};

type PayModalState =
  | { mode: "single"; bill: BillListItem }
  | {
      mode: "bulk";
      account: BillAccountSummary;
      bills: BillListItem[];
      totalAmount: number;
    }
  | null;

type StatusFilter = "unpaid" | "urgent" | "paid" | "all";

export function BillsSection({
  workspaceId,
  initialBills,
  accounts,
  defaultCurrency,
  locale,
  initialAccountFilter = "",
  formSlot,
}: {
  workspaceId: string;
  initialBills: BillListItem[];
  accounts: BillAccountSummary[];
  defaultCurrency: string;
  locale: string;
  initialAccountFilter?: string;
  formSlot: React.ReactNode;
}) {
  const { toast } = useToast();
  const { mutations, enqueue } = useOptimisticStore();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("unpaid");
  const [accountFilter, setAccountFilter] = useState<string>(
    initialAccountFilter
  );
  const [payModal, setPayModal] = useState<PayModalState>(null);
  const [fundingAccountId, setFundingAccountId] = useState("");
  const [paidDate, setPaidDate] = useState(getTodayIsoDate());
  const [payError, setPayError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BillListItem | null>(null);

  const today = getTodayIsoDate();

  // Merge optimistic accounts + balances
  const liveAccounts = useMemo(() => {
    const balanceDeltas = computePendingAccountBalanceDeltas(mutations);
    const map = new Map<string, BillAccountSummary>();
    for (const acc of accounts) {
      map.set(acc.id, {
        ...acc,
        balance: acc.balance + (balanceDeltas.get(acc.id) ?? 0),
      });
    }
    for (const m of mutations) {
      if (m.payload.kind === "account:create" && !m.payload.data.is_archived) {
        const d = m.payload.data;
        if (!map.has(d.id)) {
          map.set(d.id, {
            id: d.id,
            name: d.name,
            type: d.type,
            currency: d.currency,
            balance: d.initial_balance + (balanceDeltas.get(d.id) ?? 0),
            credit_limit: d.credit_limit,
            billing_day: d.billing_day,
            due_day: d.due_day,
          });
        }
      } else if (
        m.payload.kind === "account:toggle_archive" &&
        m.payload.is_archived
      ) {
        map.delete(m.payload.id);
      }
    }
    return Array.from(map.values());
  }, [accounts, mutations]);

  // Merge optimistic bills
  const liveBills = useMemo(() => {
    const map = new Map<string, BillListItem>(
      initialBills.map((b) => [b.id, { ...b }])
    );

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "transaction:create" && p.bills?.length) {
        for (const b of p.bills) {
          if (!map.has(b.id)) {
            map.set(b.id, { ...b });
          }
        }
      } else if (p.kind === "transaction:delete") {
        for (const [billId, bill] of map.entries()) {
          if (bill.transaction_id === p.id) {
            map.delete(billId);
          }
        }
      } else if (p.kind === "transaction:bulk_delete") {
        const deletedTx = new Set(p.ids);
        for (const [billId, bill] of map.entries()) {
          if (bill.transaction_id && deletedTx.has(bill.transaction_id)) {
            map.delete(billId);
          }
        }
      } else if (p.kind === "bill:create") {
        if (!map.has(p.data.id)) {
          map.set(p.data.id, { ...p.data });
        }
      } else if (p.kind === "bill:pay") {
        const existing = map.get(p.billId);
        if (existing) {
          map.set(p.billId, {
            ...existing,
            status: "paid",
            paid_at: new Date().toISOString(),
            paid_transaction_id: p.transaction.id,
          });
        }
      } else if (p.kind === "bill:pay_bulk") {
        for (const id of p.billIds) {
          const existing = map.get(id);
          if (existing) {
            map.set(id, {
              ...existing,
              status: "paid",
              paid_at: new Date().toISOString(),
              paid_transaction_id: p.transaction.id,
            });
          }
        }
      } else if (p.kind === "bill:delete") {
        map.delete(p.id);
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.status !== b.status) return a.status === "unpaid" ? -1 : 1;
      return a.due_date.localeCompare(b.due_date);
    });
  }, [initialBills, mutations]);

  const creditAccounts = useMemo(
    () => liveAccounts.filter((a) => isCreditAccountType(a.type)),
    [liveAccounts]
  );

  const regularFundingAccounts = useMemo(
    () => liveAccounts.filter((a) => !isCreditAccountType(a.type)),
    [liveAccounts]
  );

  // KPI calculations
  const unpaidBills = liveBills.filter((b) => b.status === "unpaid");
  const totalUnpaidAmount = unpaidBills.reduce((s, b) => s + b.amount, 0);
  const urgentBills = unpaidBills.filter(
    (b) => getDaysUntil(b.due_date, today) <= 7
  );
  const totalUrgentAmount = urgentBills.reduce((s, b) => s + b.amount, 0);
  const overdueCount = unpaidBills.filter(
    (b) => getDaysUntil(b.due_date, today) < 0
  ).length;

  // Filtered list
  const filteredBills = liveBills.filter((bill) => {
    if (statusFilter === "unpaid" && bill.status !== "unpaid") return false;
    if (statusFilter === "paid" && bill.status !== "paid") return false;
    if (
      statusFilter === "urgent" &&
      (bill.status !== "unpaid" || getDaysUntil(bill.due_date, today) > 7)
    ) {
      return false;
    }

    if (accountFilter === "__manual__") {
      if (bill.account_id !== null) return false;
    } else if (accountFilter) {
      if (bill.account_id !== accountFilter) return false;
    }

    return true;
  });

  function openSinglePayModal(bill: BillListItem) {
    const eligible = liveAccounts.filter(
      (a) =>
        a.id !== bill.account_id &&
        a.currency === bill.currency &&
        !isCreditAccountType(a.type)
    );
    const fallback = liveAccounts.filter(
      (a) => a.id !== bill.account_id && a.currency === bill.currency
    );
    setFundingAccountId(eligible[0]?.id ?? fallback[0]?.id ?? "");
    setPaidDate(getTodayIsoDate());
    setPayError(null);
    setPayModal({ mode: "single", bill });
  }

  function openBulkPayModal(account: BillAccountSummary) {
    const accountUnpaid = unpaidBills.filter((b) => b.account_id === account.id);
    if (accountUnpaid.length === 0) return;

    const totalAmount = accountUnpaid.reduce((sum, b) => sum + b.amount, 0);
    const eligible = regularFundingAccounts.filter(
      (a) => a.currency === account.currency
    );
    setFundingAccountId(eligible[0]?.id ?? "");
    setPaidDate(getTodayIsoDate());
    setPayError(null);
    setPayModal({
      mode: "bulk",
      account,
      bills: accountUnpaid,
      totalAmount,
    });
  }

  function handleConfirmPay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!payModal) return;

    const sourceAcc = liveAccounts.find((a) => a.id === fundingAccountId);
    if (!sourceAcc) {
      setPayError("Pilih akun sumber pembayaran terlebih dahulu.");
      return;
    }

    const finalDate = /^\d{4}-\d{2}-\d{2}$/.test(paidDate)
      ? paidDate
      : getTodayIsoDate();

    if (payModal.mode === "single") {
      const bill = payModal.bill;
      if (bill.account_id && bill.account_id === sourceAcc.id) {
        setPayError("Akun sumber pembayaran tidak boleh sama dengan akun tagihan.");
        return;
      }
      if (sourceAcc.currency !== bill.currency) {
        setPayError("Mata uang akun sumber harus sama dengan mata uang tagihan.");
        return;
      }

      const isCreditBill = Boolean(bill.account_id);
      const installmentSuffix =
        bill.installment_total > 1
          ? ` (Cicilan ${bill.installment_number}/${bill.installment_total})`
          : "";
      const noteText = `Bayar tagihan: ${bill.title}${installmentSuffix}`;

      enqueue({
        kind: "bill:pay",
        billId: bill.id,
        fundingAccountId: sourceAcc.id,
        paidDate: finalDate,
        transaction: {
          id: generateClientUuid(),
          workspace_id: workspaceId,
          type: isCreditBill ? "transfer" : "expense",
          account_id: sourceAcc.id,
          to_account_id: isCreditBill ? bill.account_id : null,
          category_id: isCreditBill ? null : bill.category_id,
          amount: bill.amount,
          transaction_date: finalDate,
          payee: isCreditBill ? null : bill.title,
          note: noteText,
          accountName: sourceAcc.name,
          toAccountName: isCreditBill ? bill.accountName : null,
          categoryName: isCreditBill ? null : bill.categoryName,
          currency: sourceAcc.currency,
        },
      });

      toast({
        message: `Tagihan "${bill.title}" lunas via ${sourceAcc.name}`,
        variant: "success",
        duration: 2800,
      });
    } else {
      const { account, bills, totalAmount } = payModal;
      if (sourceAcc.id === account.id) {
        setPayError("Akun sumber pembayaran tidak boleh sama dengan akun tagihan.");
        return;
      }
      if (sourceAcc.currency !== account.currency) {
        setPayError("Mata uang akun sumber harus sama dengan mata uang tagihan.");
        return;
      }

      enqueue({
        kind: "bill:pay_bulk",
        billIds: bills.map((b) => b.id),
        fundingAccountId: sourceAcc.id,
        targetAccountId: account.id,
        paidDate: finalDate,
        transaction: {
          id: generateClientUuid(),
          workspace_id: workspaceId,
          type: "transfer",
          account_id: sourceAcc.id,
          to_account_id: account.id,
          category_id: null,
          amount: Math.round(totalAmount * 100) / 100,
          transaction_date: finalDate,
          payee: null,
          note: `Bayar ${bills.length} tagihan ${account.name}`,
          accountName: sourceAcc.name,
          toAccountName: account.name,
          categoryName: null,
          currency: sourceAcc.currency,
        },
      });

      toast({
        message: `${bills.length} tagihan ${account.name} lunas via ${sourceAcc.name}`,
        variant: "success",
        duration: 2800,
      });
    }

    setPayModal(null);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    enqueue({ kind: "bill:delete", id: target.id });
    toast({
      message: `Tagihan "${target.title}" dihapus`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="neo-card bg-[#FFDE59] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
              Total Tagihan Belum Lunas
            </p>
            <ReceiptText className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <p className="font-money mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {formatCurrency(totalUnpaidAmount, defaultCurrency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/80">
            {unpaidBills.length} tagihan menunggu pembayaran
          </p>
        </div>

        <div
          className={`neo-card p-5 ${
            overdueCount > 0 ? "bg-[#FF6B6B]" : "bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
              Jatuh Tempo ≤ 7 Hari
            </p>
            {overdueCount > 0 ? (
              <AlertTriangle className="h-5 w-5" strokeWidth={2.5} />
            ) : (
              <CalendarClock className="h-5 w-5" strokeWidth={2.5} />
            )}
          </div>
          <p className="font-money mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {formatCurrency(totalUrgentAmount, defaultCurrency, locale)}
          </p>
          <p className="mt-1 text-xs font-bold text-[#121212]/80">
            {urgentBills.length} tagihan mendesak
            {overdueCount > 0 ? ` · ${overdueCount} terlambat!` : ""}
          </p>
        </div>

        <div className="neo-card bg-white p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
              Akun PayLater & Kredit
            </p>
            <CreditCard className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <p className="font-money mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {creditAccounts.length} Akun
          </p>
          <p className="mt-1 text-xs font-medium text-[#525252]">
            {creditAccounts.length > 0 ? (
              "Transaksi dari akun ini otomatis masuk ke daftar tagihan."
            ) : (
              <Link href="/accounts" className="font-bold underline">
                Buat akun PayLater di Akun & Dompet →
              </Link>
            )}
          </p>
        </div>
      </div>

      {/* Ringkasan per Akun PayLater / Kartu Kredit */}
      {creditAccounts.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
              Ringkasan Akun PayLater & Kartu Kredit
            </h2>
            <Link
              href="/accounts"
              className="text-xs font-bold underline hover:text-[#525252]"
            >
              Kelola Akun →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {creditAccounts.map((acc) => {
              const accUnpaid = unpaidBills.filter(
                (b) => b.account_id === acc.id
              );
              const accUnpaidTotal = accUnpaid.reduce(
                (sum, b) => sum + b.amount,
                0
              );
              const usedCredit = Math.max(0, -acc.balance);
              const remainingLimit =
                acc.credit_limit !== null
                  ? Math.max(0, acc.credit_limit - usedCredit)
                  : null;
              const limitPct =
                acc.credit_limit !== null && acc.credit_limit > 0
                  ? Math.min(
                      100,
                      Math.round((usedCredit / acc.credit_limit) * 100)
                    )
                  : 0;

              return (
                <div
                  key={acc.id}
                  className="neo-card flex flex-col justify-between p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FB923C]">
                          <CreditCard className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                        <div>
                          <p className="font-extrabold leading-tight">
                            {acc.name}
                          </p>
                          <p className="text-[11px] font-bold text-[#525252]">
                            {acc.type === "paylater"
                              ? "PayLater"
                              : "Kartu Kredit"}
                            {acc.due_day ? ` · Jatuh tempo tgl ${acc.due_day}` : ""}
                          </p>
                        </div>
                      </div>
                      <NeoBadge
                        variant={accUnpaid.length > 0 ? "expense" : "income"}
                      >
                        {accUnpaid.length > 0
                          ? `${accUnpaid.length} tagihan`
                          : "Lunas"}
                      </NeoBadge>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase text-[#525252]">
                        Total Tagihan Aktif
                      </p>
                      <p className="font-money text-xl font-extrabold">
                        {formatCurrency(accUnpaidTotal, acc.currency, locale)}
                      </p>
                    </div>

                    {acc.credit_limit !== null && remainingLimit !== null ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#525252]">
                          <span>
                            Sisa limit:{" "}
                            <span className="font-money text-[#121212]">
                              {formatCurrency(
                                remainingLimit,
                                acc.currency,
                                locale
                              )}
                            </span>
                          </span>
                          <span>{limitPct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full border border-[#121212] bg-[#FAF9F6]">
                          <div
                            className={`h-full ${
                              limitPct >= 85
                                ? "bg-[#FF6B6B]"
                                : limitPct >= 60
                                  ? "bg-[#FFDE59]"
                                  : "bg-[#4ADE80]"
                            }`}
                            style={{ width: `${limitPct}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 border-t-2 border-[#121212]/10 pt-3">
                    {accUnpaid.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => openBulkPayModal(acc)}
                        className="neo-btn neo-btn-primary flex-1 py-1.5 text-xs"
                      >
                        <Wallet className="h-3.5 w-3.5" strokeWidth={2.5} />
                        Bayar Semua
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        setAccountFilter(
                          accountFilter === acc.id ? "" : acc.id
                        )
                      }
                      className={`neo-btn neo-btn-secondary px-3 py-1.5 text-xs ${
                        accountFilter === acc.id ? "bg-[#FFDE59]" : ""
                      }`}
                    >
                      {accountFilter === acc.id ? "Reset Filter" : "Filter"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Manual Bill Form */}
      {formSlot}

      {/* Filter & Daftar Tagihan */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  value: "unpaid",
                  label: `Belum Lunas (${unpaidBills.length})`,
                  activeBg: "bg-[#FFDE59]",
                },
                {
                  value: "urgent",
                  label: `Mendesak (${urgentBills.length})`,
                  activeBg: "bg-[#FF6B6B]",
                },
                {
                  value: "paid",
                  label: `Lunas (${liveBills.length - unpaidBills.length})`,
                  activeBg: "bg-[#4ADE80]",
                },
                {
                  value: "all",
                  label: `Semua (${liveBills.length})`,
                  activeBg: "bg-[#60A5FA]",
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-full border-2 border-[#121212] px-3 py-1 text-xs font-bold transition-all ${
                  statusFilter === tab.value
                    ? `${tab.activeBg} shadow-[2px_2px_0px_0px_#121212]`
                    : "bg-white hover:bg-[#FAF9F6]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter berdasarkan sumber tagihan"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="neo-input w-auto min-w-44 py-1.5 text-xs font-bold"
          >
            <option value="">Semua Sumber Tagihan</option>
            <option value="__manual__">Tagihan Manual</option>
            {creditAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.type === "paylater" ? "PayLater" : "Kredit"})
              </option>
            ))}
          </select>
        </div>

        {filteredBills.length === 0 ? (
          <div className="neo-card p-8 text-center">
            <p className="text-sm font-extrabold text-[#121212]">
              Belum ada tagihan di filter ini.
            </p>
            <p className="mt-1 text-xs font-medium text-[#525252]">
              Catat transaksi pengeluaran memakai akun PayLater/Kartu Kredit
              atau tambahkan tagihan manual di atas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBills.map((bill) => {
              const daysUntil = getDaysUntil(bill.due_date, today);
              const isPaid = bill.status === "paid";
              const isOverdue = !isPaid && daysUntil < 0;
              const isDueSoon = !isPaid && daysUntil >= 0 && daysUntil <= 7;

              return (
                <div
                  key={bill.id}
                  className={`neo-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                    isPaid ? "bg-white/75 opacity-85" : "bg-white"
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-extrabold">
                        {bill.title}
                      </span>

                      {bill.accountName ? (
                        <NeoBadge variant="warning">
                          {bill.accountType === "paylater"
                            ? "PayLater"
                            : "Kredit"}
                          : {bill.accountName}
                        </NeoBadge>
                      ) : (
                        <NeoBadge variant="neutral">Tagihan Manual</NeoBadge>
                      )}

                      {bill.installment_total > 1 ? (
                        <NeoBadge variant="info">
                          Cicilan {bill.installment_number}/
                          {bill.installment_total}
                        </NeoBadge>
                      ) : null}

                      {isPaid ? (
                        <NeoBadge variant="income">Lunas</NeoBadge>
                      ) : isOverdue ? (
                        <NeoBadge variant="expense">
                          Terlambat {Math.abs(daysUntil)} hari
                        </NeoBadge>
                      ) : isDueSoon ? (
                        <NeoBadge variant="warning">
                          {daysUntil === 0
                            ? "Jatuh tempo hari ini!"
                            : `H-${daysUntil}`}
                        </NeoBadge>
                      ) : (
                        <NeoBadge variant="neutral">H-{daysUntil}</NeoBadge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#525252]">
                      <span>
                        Jatuh tempo:{" "}
                        <strong className="text-[#121212]">
                          {bill.due_date}
                        </strong>
                      </span>
                      {bill.categoryName ? (
                        <span>Kategori: {bill.categoryName}</span>
                      ) : null}
                      {bill.note ? (
                        <span className="truncate max-w-xs">
                          Catatan: {bill.note}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <p className="font-money text-lg font-extrabold">
                      {formatCurrency(bill.amount, bill.currency, locale)}
                    </p>

                    <div className="flex items-center gap-2">
                      {!isPaid ? (
                        <button
                          type="button"
                          onClick={() => openSinglePayModal(bill)}
                          className="neo-btn neo-btn-primary px-3 py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                          Bayar
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(bill)}
                        aria-label={`Hapus tagihan ${bill.title}`}
                        className="neo-btn neo-btn-secondary p-1.5 text-[#DC2626] hover:bg-[#FF6B6B] hover:text-[#121212]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Bayar Tagihan */}
      {payModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bayar Tagihan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayModal(null);
          }}
        >
          <div className="w-full max-w-md rounded-lg border-2 border-[#121212] bg-[#FAF9F6] p-5 shadow-[6px_6px_0px_0px_#121212]">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold">
                  {payModal.mode === "single"
                    ? "Bayar Tagihan"
                    : `Bayar Semua Tagihan ${payModal.account.name}`}
                </h3>
                <p className="text-xs font-medium text-[#525252]">
                  {payModal.mode === "single"
                    ? payModal.bill.title
                    : `${payModal.bills.length} tagihan belum lunas`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59]"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="space-y-4">
              <div className="rounded-md border-2 border-[#121212] bg-[#FFDE59] px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Total Pembayaran
                </p>
                <p className="font-money text-2xl font-extrabold">
                  {payModal.mode === "single"
                    ? formatCurrency(
                        payModal.bill.amount,
                        payModal.bill.currency,
                        locale
                      )
                    : formatCurrency(
                        payModal.totalAmount,
                        payModal.account.currency,
                        locale
                      )}
                </p>
              </div>

              {payError ? (
                <div
                  role="alert"
                  className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-xs font-bold"
                >
                  {payError}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label
                  htmlFor="pay_funding_account"
                  className="block text-sm font-bold"
                >
                  Bayar dari akun
                </label>
                <select
                  id="pay_funding_account"
                  value={fundingAccountId}
                  onChange={(e) => {
                    setFundingAccountId(e.target.value);
                    setPayError(null);
                  }}
                  required
                  className="neo-input text-sm"
                >
                  <option value="" disabled>
                    Pilih rekening / e-wallet / kas
                  </option>
                  {liveAccounts
                    .filter((a) => {
                      const targetAccId =
                        payModal.mode === "single"
                          ? payModal.bill.account_id
                          : payModal.account.id;
                      const targetCurr =
                        payModal.mode === "single"
                          ? payModal.bill.currency
                          : payModal.account.currency;
                      return a.id !== targetAccId && a.currency === targetCurr;
                    })
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} (
                        {formatCurrency(acc.balance, acc.currency, locale)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pay_date"
                  className="block text-sm font-bold"
                >
                  Tanggal pembayaran
                </label>
                <input
                  id="pay_date"
                  type="date"
                  required
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="neo-input text-sm"
                />
              </div>

              <div className="rounded-md border-2 border-dashed border-[#121212] bg-white px-3 py-2 text-xs font-medium text-[#525252]">
                {payModal.mode === "bulk" || payModal.bill.account_id ? (
                  <>
                    Otomatis membuat transaksi{" "}
                    <strong className="text-[#121212]">Transfer</strong> dari
                    akun pembayaran ke{" "}
                    <strong className="text-[#121212]">
                      {payModal.mode === "bulk"
                        ? payModal.account.name
                        : payModal.bill.accountName}
                    </strong>{" "}
                    sehingga saldo sumber berkurang, tagihan lunas, dan
                    pengeluaran tidak dihitung dobel.
                  </>
                ) : (
                  <>
                    Otomatis membuat transaksi{" "}
                    <strong className="text-[#121212]">Pengeluaran</strong> dari
                    akun pembayaran dan menandai tagihan ini sebagai lunas.
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="neo-btn neo-btn-secondary px-4 py-2 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="neo-btn neo-btn-primary px-5 py-2 text-sm"
                >
                  Konfirmasi Bayar
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Tagihan?"
        description={
          deleteTarget
            ? `Tagihan "${deleteTarget.title}" akan dihapus dari daftar. Transaksi awal (jika ada) tidak ikut terhapus.`
            : ""
        }
        confirmLabel="Hapus Tagihan"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
