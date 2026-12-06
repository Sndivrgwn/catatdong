import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { GoalForm } from "@/components/forms/goal-form";
import {
  GoalSection,
  type GoalListItem,
} from "@/components/forms/goal-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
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

  const goalList: GoalListItem[] = (goals ?? []).map((g) => {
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
      id: g.id,
      name: g.name,
      target_date: g.target_date,
      is_completed: g.is_completed,
      target,
      saved,
      remaining,
      pct,
      monthlyNeeded,
      recent: recentByGoal.get(g.id) ?? [],
    };
  });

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

      <GoalSection
        workspaceId={activeWorkspace.id}
        goals={goalList}
        currency={currency}
        locale={locale}
        formSlot={
          <GoalForm
            workspaceId={activeWorkspace.id}
            currency={currency}
            locale={locale}
          />
        }
      />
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
