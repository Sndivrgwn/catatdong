"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Pause,
  Play,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { generateClientUuid } from "@/lib/optimistic/storage";

export type RecurringRuleListItem = {
  id: string;
  account_id: string;
  category_id: string | null;
  type: "income" | "expense";
  amount: number;
  note: string | null;
  frequency: string;
  interval_count: number;
  end_date: string | null;
  next_run_date: string;
  is_active: boolean;
  accountName: string;
  categoryName: string | null;
  currency: string;
  daysUntil: number;
  estMonthlyExpense: number;
};

const FREQ_LABELS: Record<string, string> = {
  daily: "hari",
  weekly: "minggu",
  monthly: "bulan",
  yearly: "tahun",
};

function getDaysUntil(isoDate: string, todayIso: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date(ty, tm - 1, td);
  return Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function estimateMonthlyExpense(
  amount: number,
  frequency: string,
  intervalCount: number
): number {
  const safeInterval = Math.max(1, intervalCount);
  if (frequency === "daily") return (amount * 30) / safeInterval;
  if (frequency === "weekly") return (amount * 4.33) / safeInterval;
  if (frequency === "monthly") return amount / safeInterval;
  if (frequency === "yearly") return amount / (12 * safeInterval);
  return 0;
}

function advanceIsoDate(
  isoDate: string,
  frequency: string,
  intervalCount: number
): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (frequency === "daily") date.setDate(date.getDate() + intervalCount);
  if (frequency === "weekly") date.setDate(date.getDate() + intervalCount * 7);
  if (frequency === "monthly") date.setMonth(date.getMonth() + intervalCount);
  if (frequency === "yearly")
    date.setFullYear(date.getFullYear() + intervalCount);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function RecurringSection({
  workspaceId,
  rules,
  defaultCurrency,
  locale,
  formSlot,
}: {
  workspaceId: string;
  rules: RecurringRuleListItem[];
  defaultCurrency: string;
  locale: string;
  formSlot: React.ReactNode;
}) {
  const { toast } = useToast();
  const { mutations, enqueue } = useOptimisticStore();
  const [confirmTarget, setConfirmTarget] =
    useState<RecurringRuleListItem | null>(null);

  const optimisticRules = useMemo(() => {
    const today = getTodayIsoDate();
    const map = new Map<string, RecurringRuleListItem>(
      rules.map((r) => [r.id, { ...r }])
    );

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "recurring:create") {
        if (!map.has(p.data.id)) {
          map.set(p.data.id, {
            id: p.data.id,
            account_id: p.data.account_id,
            category_id: p.data.category_id,
            type: p.data.type,
            amount: p.data.amount,
            note: p.data.note,
            frequency: p.data.frequency,
            interval_count: p.data.interval_count,
            end_date: p.data.end_date,
            next_run_date: p.data.next_run_date,
            is_active: p.data.is_active,
            accountName: p.data.accountName,
            categoryName: p.data.categoryName,
            currency: p.data.currency,
            daysUntil: getDaysUntil(p.data.next_run_date, today),
            estMonthlyExpense: estimateMonthlyExpense(
              p.data.amount,
              p.data.frequency,
              p.data.interval_count
            ),
          });
        }
      } else if (p.kind === "recurring:toggle_active") {
        const existing = map.get(p.id);
        if (existing) {
          map.set(p.id, { ...existing, is_active: p.is_active });
        }
      } else if (p.kind === "recurring:delete") {
        map.delete(p.id);
      } else if (p.kind === "recurring:run_now") {
        const existing = map.get(p.ruleId);
        if (existing) {
          map.set(p.ruleId, {
            ...existing,
            next_run_date: p.nextRunDate,
            daysUntil: getDaysUntil(p.nextRunDate, today),
            is_active: p.shouldDeactivate ? false : existing.is_active,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return a.next_run_date.localeCompare(b.next_run_date);
    });
  }, [rules, mutations]);

  const activeCount = optimisticRules.filter((r) => r.is_active).length;
  const dueSoonCount = optimisticRules.filter(
    (r) => r.is_active && r.daysUntil <= 7
  ).length;
  const estMonthlyExpense = optimisticRules
    .filter((r) => r.is_active && r.type === "expense")
    .reduce((sum, r) => sum + r.estMonthlyExpense, 0);

  function getRuleTitle(rule: RecurringRuleListItem) {
    return (
      rule.note ||
      rule.categoryName ||
      (rule.type === "income" ? "Pemasukan Rutin" : "Pengeluaran Rutin")
    );
  }

  function handleToggleActive(rule: RecurringRuleListItem) {
    const nextActive = !rule.is_active;
    enqueue({
      kind: "recurring:toggle_active",
      id: rule.id,
      is_active: nextActive,
    });
    toast({
      message: nextActive
        ? `Jadwal "${getRuleTitle(rule)}" diaktifkan`
        : `Jadwal "${getRuleTitle(rule)}" dijeda`,
      variant: "success",
      duration: 2400,
    });
  }

  function handleRunNow(rule: RecurringRuleListItem) {
    const nextRunDate = advanceIsoDate(
      rule.next_run_date,
      rule.frequency,
      rule.interval_count
    );
    const shouldDeactivate = Boolean(rule.end_date && nextRunDate > rule.end_date);
    const transactionId = generateClientUuid();

    enqueue({
      kind: "recurring:run_now",
      ruleId: rule.id,
      transactionId,
      nextRunDate,
      shouldDeactivate,
      transaction: {
        id: transactionId,
        workspace_id: workspaceId,
        type: rule.type,
        account_id: rule.account_id,
        to_account_id: null,
        category_id: rule.category_id,
        amount: rule.amount,
        transaction_date: rule.next_run_date,
        payee: null,
        note: rule.note,
        accountName: rule.accountName,
        toAccountName: null,
        categoryName: rule.categoryName,
        currency: rule.currency,
      },
    });

    toast({
      message: `Transaksi "${getRuleTitle(rule)}" tercatat`,
      variant: "success",
      duration: 2400,
    });
  }

  function handleConfirmDelete() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);

    enqueue({
      kind: "recurring:delete",
      id: target.id,
    });
    toast({
      message: `Jadwal "${getRuleTitle(target)}" dihapus`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <>
      {/* Ringkasan */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="neo-card p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
            Jadwal Aktif
          </p>
          <p className="font-money mt-2 text-2xl font-bold">{activeCount}</p>
        </div>
        <div
          className={`neo-card p-5 ${
            dueSoonCount > 0 ? "bg-[#FB923C]" : "bg-[#4ADE80]"
          }`}
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Jatuh Tempo ≤ 7 Hari
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {dueSoonCount}
          </p>
        </div>
        <div className="neo-card bg-[#FFDE59] p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Est. Pengeluaran / Bln
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(
              Math.round(estMonthlyExpense),
              defaultCurrency,
              locale
            )}
          </p>
        </div>
      </section>

      {formSlot}

      {/* Daftar Jadwal */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Jadwal ({optimisticRules.length})
        </h2>

        {optimisticRules.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada jadwal transaksi berulang. Tambahkan tagihan atau gaji
            rutin di atas!
          </div>
        ) : (
          <div className="space-y-3">
            {optimisticRules.map((rule) => {
              const isOverdue = rule.is_active && rule.daysUntil <= 0;
              const isDueSoon =
                rule.is_active && rule.daysUntil > 0 && rule.daysUntil <= 7;

              const freqText =
                rule.interval_count === 1
                  ? `Setiap ${FREQ_LABELS[rule.frequency] ?? rule.frequency}`
                  : `Setiap ${rule.interval_count} ${FREQ_LABELS[rule.frequency] ?? rule.frequency}`;

              return (
                <div
                  key={rule.id}
                  className={`neo-card p-5 transition-opacity ${
                    !rule.is_active ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] ${
                          rule.type === "income"
                            ? "bg-[#4ADE80]"
                            : "bg-[#FF6B6B]"
                        }`}
                      >
                        <Repeat className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-extrabold">
                            {getRuleTitle(rule)}
                          </h3>

                          {!rule.is_active ? (
                            <NeoBadge variant="neutral">Dijeda</NeoBadge>
                          ) : isOverdue ? (
                            <NeoBadge variant="expense">
                              <AlertTriangle
                                className="h-3 w-3"
                                strokeWidth={2.5}
                              />
                              Jatuh Tempo!
                            </NeoBadge>
                          ) : isDueSoon ? (
                            <NeoBadge variant="warning">
                              {rule.daysUntil} hari lagi
                            </NeoBadge>
                          ) : null}
                        </div>

                        <p className="mt-0.5 text-xs font-medium text-[#525252]">
                          {freqText} · {rule.accountName}
                          {rule.categoryName ? ` · ${rule.categoryName}` : ""}
                        </p>
                        <p className="mt-1 text-xs font-bold text-[#121212]">
                          Jadwal berikutnya:{" "}
                          <span className="font-money">
                            {rule.next_run_date}
                          </span>
                          {rule.end_date ? ` (s.d. ${rule.end_date})` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end">
                      <span
                        className={`font-money text-lg font-bold ${
                          rule.type === "income"
                            ? "text-emerald-700"
                            : "text-[#121212]"
                        }`}
                      >
                        {rule.type === "income" ? "+" : "-"}
                        {formatCurrency(rule.amount, rule.currency, locale)}
                      </span>

                      <div className="flex items-center gap-2">
                        {rule.is_active ? (
                          <button
                            type="button"
                            onClick={() => handleRunNow(rule)}
                            className="neo-btn neo-btn-primary px-3 py-1.5 text-xs"
                          >
                            <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
                            Catat Sekarang
                          </button>
                        ) : null}

                        <button
                          type="button"
                          aria-label={
                            rule.is_active ? "Jeda jadwal" : "Aktifkan jadwal"
                          }
                          onClick={() => handleToggleActive(rule)}
                          className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59] active:translate-y-px"
                        >
                          {rule.is_active ? (
                            <Pause className="h-4 w-4" strokeWidth={2.5} />
                          ) : (
                            <Play className="h-4 w-4" strokeWidth={2.5} />
                          )}
                        </button>

                        <button
                          type="button"
                          aria-label="Hapus jadwal"
                          onClick={() => setConfirmTarget(rule)}
                          className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B] active:translate-y-px"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Hapus jadwal berulang?"
        description={
          confirmTarget
            ? `Jadwal "${getRuleTitle(confirmTarget)}" akan dihapus. Transaksi yang sudah tercatat sebelumnya tidak akan terhapus.`
            : ""
        }
        confirmLabel="Hapus Jadwal"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}
