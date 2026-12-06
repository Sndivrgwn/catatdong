"use client";

import { useOptimistic, useState, useTransition } from "react";
import { CheckCircle2, Target, Trash2 } from "lucide-react";
import { GoalContributionForm } from "@/components/forms/goal-contribution-form";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";
import { deleteGoal, toggleGoalCompleted } from "@/lib/actions/goals";
import { formatCurrency } from "@/lib/money";

export type GoalListItem = {
  id: string;
  name: string;
  target_date: string | null;
  is_completed: boolean;
  target: number;
  saved: number;
  remaining: number;
  pct: number;
  monthlyNeeded: number | null;
  recent: Array<{
    id: string;
    amount: number;
    contributed_on: string;
    note: string | null;
  }>;
};

type GoalOptimisticAction =
  | { type: "delete"; id: string }
  | { type: "toggle"; id: string; is_completed: boolean };

export function GoalSection({
  workspaceId,
  goals,
  currency,
  locale,
  formSlot,
}: {
  workspaceId: string;
  goals: GoalListItem[];
  currency: string;
  locale: string;
  formSlot: React.ReactNode;
}) {
  const { toast } = useToast();
  const [confirmTarget, setConfirmTarget] = useState<GoalListItem | null>(null);
  const [, startTransition] = useTransition();

  const [optimisticGoals, dispatchOptimistic] = useOptimistic(
    goals,
    (current, action: GoalOptimisticAction) => {
      if (action.type === "delete") {
        return current.filter((g) => g.id !== action.id);
      }
      return current.map((g) =>
        g.id === action.id ? { ...g, is_completed: action.is_completed } : g
      );
    }
  );

  const totalSaved = optimisticGoals.reduce((sum, g) => sum + g.saved, 0);
  const totalTarget = optimisticGoals.reduce((sum, g) => sum + g.target, 0);
  const completedCount = optimisticGoals.filter(
    (g) => g.is_completed || g.pct >= 100
  ).length;

  function handleToggleCompleted(goal: GoalListItem) {
    const nextCompleted = !goal.is_completed;
    startTransition(async () => {
      dispatchOptimistic({
        type: "toggle",
        id: goal.id,
        is_completed: nextCompleted,
      });
      const res = await toggleGoalCompleted(goal.id, nextCompleted);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal memperbarui status tujuan.",
          variant: "error",
        });
        return;
      }
      toast({
        message: nextCompleted
          ? `"${goal.name}" ditandai tercapai`
          : `"${goal.name}" ditandai belum selesai`,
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
      const res = await deleteGoal(target.id);
      if (!res.ok) {
        toast({
          message: res.error ?? "Gagal menghapus tujuan tabungan.",
          variant: "error",
        });
        return;
      }
      toast({
        message: `Tujuan "${target.name}" dihapus`,
        variant: "success",
      });
    });
  }

  return (
    <>
      {/* Ringkasan */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="neo-card bg-[#60A5FA] p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Total Terkumpul
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalSaved, currency, locale)}
          </p>
        </div>
        <div className="neo-card p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
            Total Target
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {formatCurrency(totalTarget, currency, locale)}
          </p>
        </div>
        <div className="neo-card bg-[#4ADE80] p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#121212]">
            Tercapai
          </p>
          <p className="font-money mt-2 text-2xl font-bold text-[#121212]">
            {completedCount} / {optimisticGoals.length}
          </p>
        </div>
      </section>

      {formSlot}

      {/* Daftar Tujuan */}
      <section className="space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Tujuan ({optimisticGoals.length})
        </h2>

        {optimisticGoals.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada tujuan tabungan. Mulai buat target pertamamu di atas!
          </div>
        ) : (
          <div className="space-y-4">
            {optimisticGoals.map((goal) => {
              const reached = goal.is_completed || goal.pct >= 100;
              const barWidth = Math.min(100, goal.pct);

              return (
                <div key={goal.id} className="neo-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] ${
                          reached ? "bg-[#4ADE80]" : "bg-[#60A5FA]"
                        }`}
                      >
                        <Target className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold">
                            {goal.name}
                          </h3>
                          {reached ? (
                            <NeoBadge variant="income">Tercapai!</NeoBadge>
                          ) : null}
                        </div>
                        <p className="text-xs font-medium text-[#525252]">
                          {goal.target_date
                            ? `Tenggat: ${goal.target_date}`
                            : "Tanpa tenggat"}
                          {goal.monthlyNeeded
                            ? ` · Estimasi nabung ${formatCurrency(goal.monthlyNeeded, currency, locale)}/bln`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-money text-base font-bold">
                        {Math.round(goal.pct)}%
                      </span>

                      <button
                        type="button"
                        aria-label={
                          goal.is_completed
                            ? "Tandai belum selesai"
                            : "Tandai selesai"
                        }
                        onClick={() => handleToggleCompleted(goal)}
                        className={`flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] active:translate-y-px ${
                          goal.is_completed
                            ? "bg-[#4ADE80]"
                            : "bg-white hover:bg-[#4ADE80]"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>

                      <button
                        type="button"
                        aria-label="Hapus tujuan"
                        onClick={() => setConfirmTarget(goal)}
                        className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B] active:translate-y-px"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>

                  {/* 24px Neobrutalism Progress Bar */}
                  <div className="mt-3 h-6 w-full overflow-hidden rounded-sm border-2 border-[#121212] bg-[#FAF9F6]">
                    <div
                      className={`h-full transition-all ${
                        reached ? "bg-[#4ADE80]" : "bg-[#60A5FA]"
                      } ${
                        barWidth > 0 && barWidth < 100
                          ? "border-r-2 border-[#121212]"
                          : ""
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs font-bold text-[#525252]">
                    <span>
                      Terkumpul:{" "}
                      <span className="font-money text-[#121212]">
                        {formatCurrency(goal.saved, currency, locale)}
                      </span>{" "}
                      /{" "}
                      <span className="font-money">
                        {formatCurrency(goal.target, currency, locale)}
                      </span>
                    </span>
                    <span className="font-money text-[#121212]">
                      Kurang: {formatCurrency(goal.remaining, currency, locale)}
                    </span>
                  </div>

                  {goal.recent.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {goal.recent.map((c) => (
                        <span
                          key={c.id}
                          className="rounded-full border-2 border-[#121212] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-bold"
                        >
                          <span className="font-money">
                            {c.amount >= 0 ? "+" : ""}
                            {formatCurrency(c.amount, currency, locale)}
                          </span>{" "}
                          · {c.contributed_on}
                          {c.note ? ` (${c.note})` : ""}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <GoalContributionForm
                    workspaceId={workspaceId}
                    goalId={goal.id}
                    currency={currency}
                    locale={locale}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Hapus tujuan tabungan?"
        description={
          confirmTarget
            ? `Tujuan "${confirmTarget.name}" beserta riwayat kontribusinya akan dihapus permanen.`
            : ""
        }
        confirmLabel="Hapus Tujuan"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}
