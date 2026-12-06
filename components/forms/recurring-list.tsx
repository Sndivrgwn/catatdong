"use client";

import { useOptimistic, useState, useTransition } from "react";
import {
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import {
  deleteRecurringRule,
  runRecurringRuleNow,
  toggleRecurringActive,
} from "@/lib/actions/recurring";
import { formatCurrency } from "@/lib/money";

export type RecurringRuleListItem = {
  id: string;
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

type RecurringOptimisticAction =
  | { type: "delete"; id: string }
  | { type: "toggle"; id: string; is_active: boolean };

export function RecurringSection({
  rules,
  defaultCurrency,
  locale,
  formSlot,
}: {
  rules: RecurringRuleListItem[];
  defaultCurrency: string;
  locale: string;
  formSlot: React.ReactNode;
}) {
  const { toast } = useToast();
  const [confirmTarget, setConfirmTarget] =
    useState<RecurringRuleListItem | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const [optimisticRules, dispatchOptimistic] = useOptimistic(
    rules,
    (current, action: RecurringOptimisticAction) => {
      if (action.type === "delete") {
        return current.filter((r) => r.id !== action.id);
      }
      return current.map((r) =>
        r.id === action.id ? { ...r, is_active: action.is_active } : r
      );
    }
  );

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
    startTransition(async () => {
      dispatchOptimistic({
        type: "toggle",
        id: rule.id,
        is_active: nextActive,
      });
      const res = await toggleRecurringActive(rule.id, nextActive);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal memperbarui status jadwal.",
          variant: "error",
        });
        return;
      }
      toast({
        message: nextActive
          ? `Jadwal "${getRuleTitle(rule)}" diaktifkan`
          : `Jadwal "${getRuleTitle(rule)}" dijeda`,
        variant: "success",
      });
    });
  }

  function handleRunNow(rule: RecurringRuleListItem) {
    setRunningId(rule.id);
    startTransition(async () => {
      const res = await runRecurringRuleNow(rule.id);
      setRunningId(null);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal mencatat transaksi dari jadwal.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `Transaksi "${getRuleTitle(rule)}" berhasil dicatat`,
        variant: "success",
      });
    });
  }

  function handleConfirmDelete() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);

    startTransition(async () => {
      dispatchOptimistic({ type: "delete", id: target.id });
      const res = await deleteRecurringRule(target.id);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal menghapus jadwal berulang.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `Jadwal "${getRuleTitle(target)}" dihapus`,
        variant: "success",
      });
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
              const isRunning = runningId === rule.id;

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
                            disabled={isRunning}
                            onClick={() => handleRunNow(rule)}
                            className="neo-btn neo-btn-primary px-3 py-1.5 text-xs disabled:opacity-60"
                          >
                            {isRunning ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={2.5}
                              />
                            ) : (
                              <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
                            )}
                            {isRunning ? "Mencatat..." : "Catat Sekarang"}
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
