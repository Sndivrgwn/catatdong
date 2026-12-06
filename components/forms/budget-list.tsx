"use client";

import { useOptimistic, useState, useTransition } from "react";
import { AlertTriangle, Copy, Loader2, Trash2 } from "lucide-react";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { copyPreviousMonthBudgets, deleteBudget } from "@/lib/actions/budgets";
import { formatCurrency } from "@/lib/money";

export type BudgetListRow = {
  id: string;
  categoryName: string;
  categoryColor: string;
  limit: number;
  spent: number;
  remaining: number;
  pct: number;
};

export function CopyPreviousBudgetsButton({
  workspaceId,
  sourcePeriod,
  targetPeriod,
}: {
  workspaceId: string;
  sourcePeriod: string;
  targetPeriod: string;
}) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  function handleCopy() {
    startTransition(async () => {
      const res = await copyPreviousMonthBudgets({
        workspaceId,
        sourcePeriod,
        targetPeriod,
      });
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal menyalin anggaran bulan lalu.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `${res.copiedCount ?? 0} anggaran bulan lalu berhasil disalin`,
        variant: "success",
      });
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleCopy}
      className="neo-btn neo-btn-secondary w-full px-3 py-2 text-xs disabled:opacity-60 sm:w-auto"
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} />
      ) : (
        <Copy className="h-3.5 w-3.5" strokeWidth={2.5} />
      )}
      {isPending ? "Menyalin..." : "Salin Anggaran Bulan Lalu"}
    </button>
  );
}

export function BudgetSection({
  rows,
  monthLabel,
  currency,
  locale,
  formSlot,
}: {
  rows: BudgetListRow[];
  monthLabel: string;
  currency: string;
  locale: string;
  formSlot: React.ReactNode;
}) {
  const { toast } = useToast();
  const [confirmTarget, setConfirmTarget] = useState<BudgetListRow | null>(
    null
  );
  const [, startTransition] = useTransition();

  const [optimisticRows, removeOptimisticRow] = useOptimistic(
    rows,
    (current, idToRemove: string) =>
      current.filter((row) => row.id !== idToRemove)
  );

  const totalBudget = optimisticRows.reduce((sum, r) => sum + r.limit, 0);
  const totalSpent = optimisticRows.reduce((sum, r) => sum + r.spent, 0);
  const totalRemaining = totalBudget - totalSpent;

  function handleConfirmDelete() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);

    startTransition(async () => {
      removeOptimisticRow(target.id);
      const res = await deleteBudget(target.id);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal menghapus anggaran.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `Anggaran "${target.categoryName}" dihapus`,
        variant: "success",
      });
    });
  }

  return (
    <>
      {/* Ringkasan Anggaran */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="neo-card p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
            Total Anggaran
          </p>
          <p className="font-money mt-2 text-2xl font-bold">
            {formatCurrency(totalBudget, currency, locale)}
          </p>
        </div>
        <div className="neo-card bg-[#FF6B6B] p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Total Terpakai
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalSpent, currency, locale)}
          </p>
        </div>
        <div
          className={`neo-card p-5 ${
            totalRemaining < 0 ? "bg-[#FB923C]" : "bg-[#4ADE80]"
          }`}
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Sisa Anggaran
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalRemaining, currency, locale)}
          </p>
        </div>
      </section>

      {formSlot}

      {/* Daftar Progress Anggaran Neobrutalism */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Anggaran ({optimisticRows.length})
        </h2>

        {optimisticRows.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada anggaran untuk {monthLabel}. Atur di atas atau klik
            &ldquo;Salin Anggaran Bulan Lalu&rdquo;.
          </div>
        ) : (
          <div className="space-y-4">
            {optimisticRows.map((row) => {
              const isOver = row.pct >= 100;
              const isWarning = !isOver && row.pct >= 80;
              const barBg = isOver
                ? "bg-[#FF6B6B]"
                : isWarning
                  ? "bg-[#FB923C]"
                  : "bg-[#4ADE80]";
              const barWidth = Math.min(row.pct, 100);

              return (
                <div key={row.id} className="neo-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-[#121212]"
                        style={{ backgroundColor: row.categoryColor }}
                      />
                      <span className="text-base font-extrabold">
                        {row.categoryName}
                      </span>

                      {isOver ? (
                        <NeoBadge variant="expense">
                          <AlertTriangle
                            className="h-3 w-3"
                            strokeWidth={2.5}
                          />
                          Overbudget
                        </NeoBadge>
                      ) : isWarning ? (
                        <NeoBadge variant="warning">
                          <AlertTriangle
                            className="h-3 w-3"
                            strokeWidth={2.5}
                          />
                          Hampir Habis!
                        </NeoBadge>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-money text-base font-bold">
                        {Math.round(row.pct)}%
                      </span>
                      <button
                        type="button"
                        aria-label="Hapus anggaran"
                        onClick={() => setConfirmTarget(row)}
                        className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B] active:translate-y-px"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>

                  {/* 24px Neobrutalism Progress Bar */}
                  <div className="mt-3 h-6 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className={`h-full transition-all ${barBg} ${
                        barWidth > 0 && barWidth < 100
                          ? "border-r-2 border-[#121212]"
                          : ""
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs font-bold text-[#525252]">
                    <span>
                      Terpakai:{" "}
                      <span className="font-money text-[#121212]">
                        {formatCurrency(row.spent, currency, locale)}
                      </span>{" "}
                      /{" "}
                      <span className="font-money">
                        {formatCurrency(row.limit, currency, locale)}
                      </span>
                    </span>
                    <span className="font-money text-[#121212]">
                      {row.remaining >= 0 ? "Sisa: " : "Kelebihan: "}
                      {formatCurrency(
                        Math.abs(row.remaining),
                        currency,
                        locale
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Hapus anggaran ini?"
        description={
          confirmTarget
            ? `Anggaran untuk kategori "${confirmTarget.categoryName}" pada ${monthLabel} akan dihapus.`
            : ""
        }
        confirmLabel="Hapus Anggaran"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}
