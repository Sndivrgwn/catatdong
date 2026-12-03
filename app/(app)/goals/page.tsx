import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { CheckCircle2, Target, Trash2 } from "lucide-react";
import { GoalContributionForm } from "@/components/forms/goal-contribution-form";
import { GoalForm } from "@/components/forms/goal-form";
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { deleteGoal, toggleGoalCompleted } from "@/lib/actions/goals";
import { formatCurrency } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

function getMonthsRemaining(targetDate: string | null): number | null {
  if (!targetDate) return null;
  const now = new Date();
  const [y, m, d] = targetDate.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.ceil(
    (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 0) return 0;
  return Math.max(1, Math.ceil(diffDays / 30));
}

async function GoalsContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();
  const locale = profile?.locale ?? "id-ID";
  const currency = profile?.default_currency ?? "IDR";

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const [{ data: goals }, { data: contributions }] = await Promise.all([
    supabase
      .from("goals")
      .select("id, name, target_amount, target_date, is_completed, created_at")
      .eq("workspace_id", activeWorkspace.id)
      .order("is_completed", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("goal_contributions")
      .select("id, goal_id, amount, contributed_on, note")
      .eq("workspace_id", activeWorkspace.id)
      .order("contributed_on", { ascending: false }),
  ]);

  const savedByGoal = new Map<string, number>();
  const recentByGoal = new Map<
    string,
    Array<{ id: string; amount: number; contributed_on: string; note: string | null }>
  >();

  for (const c of contributions ?? []) {
    const amt = Number(c.amount);
    savedByGoal.set(c.goal_id, (savedByGoal.get(c.goal_id) ?? 0) + amt);
    const list = recentByGoal.get(c.goal_id) ?? [];
    if (list.length < 3) {
      list.push({
        id: c.id,
        amount: amt,
        contributed_on: c.contributed_on,
        note: c.note,
      });
      recentByGoal.set(c.goal_id, list);
    }
  }

  const goalList = (goals ?? []).map((g) => {
    const target = Number(g.target_amount);
    const saved = Math.max(0, savedByGoal.get(g.id) ?? 0);
    const remaining = Math.max(0, target - saved);
    const pct = target > 0 ? (saved / target) * 100 : 0;
    const monthsLeft = getMonthsRemaining(g.target_date);
    const monthlyNeeded =
      monthsLeft && monthsLeft > 0 && remaining > 0
        ? Math.ceil(remaining / monthsLeft)
        : null;

    return {
      ...g,
      target,
      saved,
      remaining,
      pct,
      monthsLeft,
      monthlyNeeded,
      recent: recentByGoal.get(g.id) ?? [],
    };
  });

  const totalSaved = goalList.reduce((sum, g) => sum + g.saved, 0);
  const totalTarget = goalList.reduce((sum, g) => sum + g.target, 0);
  const completedCount = goalList.filter(
    (g) => g.is_completed || g.pct >= 100
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Tujuan Tabungan
        </h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Tetapkan target finansial dan catat progres tabungan secara virtual.
        </p>
      </div>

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
            {completedCount} / {goalList.length}
          </p>
        </div>
      </section>

      <GoalForm
        workspaceId={activeWorkspace.id}
        currency={currency}
        locale={locale}
      />

      {/* Daftar Tujuan */}
      <section className="space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Tujuan ({goalList.length})
        </h2>

        {goalList.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada tujuan tabungan. Mulai buat target pertamamu di atas!
          </div>
        ) : (
          <div className="space-y-4">
            {goalList.map((goal) => {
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

                      <form action={toggleGoalCompleted}>
                        <input type="hidden" name="id" value={goal.id} />
                        <input
                          type="hidden"
                          name="is_completed"
                          value={String(!goal.is_completed)}
                        />
                        <button
                          type="submit"
                          aria-label={
                            goal.is_completed
                              ? "Tandai belum selesai"
                              : "Tandai selesai"
                          }
                          className={`flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] ${
                            goal.is_completed
                              ? "bg-[#4ADE80]"
                              : "bg-white hover:bg-[#4ADE80]"
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
                        </button>
                      </form>

                      <form action={deleteGoal}>
                        <input type="hidden" name="id" value={goal.id} />
                        <button
                          type="submit"
                          aria-label="Hapus tujuan"
                          className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B]"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                        </button>
                      </form>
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
                    workspaceId={activeWorkspace.id}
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
    </div>
  );
}

export default function GoalsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <GoalsContent />
    </Suspense>
  );
}
