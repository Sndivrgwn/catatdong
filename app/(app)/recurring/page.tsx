import { cacheLife } from "next/cache";
import { Suspense } from "react";
import {
  AlertTriangle,
  Pause,
  Play,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { RecurringForm } from "@/components/forms/recurring-form";
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import {
  deleteRecurringRule,
  runRecurringRuleNow,
  toggleRecurringActive,
} from "@/lib/actions/recurring";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { requireAuthContext } from "@/lib/queries/session";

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

async function RecurringContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();
  const locale = profile?.locale ?? "id-ID";
  const defaultCurrency = profile?.default_currency ?? "IDR";

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const today = getTodayIsoDate();

  const [{ data: accounts }, { data: categories }, { data: rules }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, currency, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("categories")
        .select("id, name, type, is_archived")
        .eq("workspace_id", activeWorkspace.id)
        .order("name", { ascending: true }),
      supabase
        .from("recurring_rules")
        .select(
          "id, account_id, category_id, type, amount, note, frequency, interval_count, start_date, end_date, next_run_date, is_active"
        )
        .eq("workspace_id", activeWorkspace.id)
        .order("is_active", { ascending: false })
        .order("next_run_date", { ascending: true }),
    ]);

  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const activeCategories = (categories ?? []).filter((c) => !c.is_archived);
  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));

  const ruleList = rules ?? [];
  const activeCount = ruleList.filter((r) => r.is_active).length;
  const dueSoonCount = ruleList.filter(
    (r) => r.is_active && getDaysUntil(r.next_run_date, today) <= 7
  ).length;
  const estMonthlyExpense = ruleList
    .filter((r) => r.is_active && r.type === "expense")
    .reduce(
      (sum, r) =>
        sum +
        estimateMonthlyExpense(
          Number(r.amount),
          r.frequency,
          r.interval_count
        ),
      0
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Transaksi Berulang
        </h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Otomatiskan tagihan rutin & pemasukan berkala dengan pengingat jatuh
          tempo.
        </p>
      </div>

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

      <RecurringForm
        workspaceId={activeWorkspace.id}
        accounts={activeAccounts}
        categories={activeCategories}
        locale={locale}
      />

      {/* Daftar Jadwal */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#525252]">
          Daftar Jadwal ({ruleList.length})
        </h2>

        {ruleList.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-[#121212] bg-white p-8 text-center text-sm font-bold text-[#525252]">
            Belum ada jadwal transaksi berulang. Tambahkan tagihan atau gaji
            rutin di atas!
          </div>
        ) : (
          <div className="space-y-3">
            {ruleList.map((rule) => {
              const account = accountMap.get(rule.account_id);
              const category = rule.category_id
                ? categoryMap.get(rule.category_id)
                : null;
              const currency = account?.currency ?? defaultCurrency;
              const daysUntil = getDaysUntil(rule.next_run_date, today);
              const isOverdue = rule.is_active && daysUntil <= 0;
              const isDueSoon =
                rule.is_active && daysUntil > 0 && daysUntil <= 7;

              const freqText =
                rule.interval_count === 1
                  ? `Setiap ${FREQ_LABELS[rule.frequency] ?? rule.frequency}`
                  : `Setiap ${rule.interval_count} ${FREQ_LABELS[rule.frequency] ?? rule.frequency}`;

              return (
                <div
                  key={rule.id}
                  className={`neo-card p-5 ${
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
                            {rule.note ||
                              category?.name ||
                              (rule.type === "income"
                                ? "Pemasukan Rutin"
                                : "Pengeluaran Rutin")}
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
                              {daysUntil} hari lagi
                            </NeoBadge>
                          ) : null}
                        </div>

                        <p className="mt-0.5 text-xs font-medium text-[#525252]">
                          {freqText} · {account?.name ?? "-"}
                          {category ? ` · ${category.name}` : ""}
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
                        {formatCurrency(Number(rule.amount), currency, locale)}
                      </span>

                      <div className="flex items-center gap-2">
                        {rule.is_active ? (
                          <form action={runRecurringRuleNow}>
                            <input type="hidden" name="id" value={rule.id} />
                            <button
                              type="submit"
                              className="neo-btn neo-btn-primary px-3 py-1.5 text-xs"
                            >
                              <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
                              Catat Sekarang
                            </button>
                          </form>
                        ) : null}

                        <form action={toggleRecurringActive}>
                          <input type="hidden" name="id" value={rule.id} />
                          <input
                            type="hidden"
                            name="is_active"
                            value={String(!rule.is_active)}
                          />
                          <button
                            type="submit"
                            aria-label={
                              rule.is_active ? "Jeda jadwal" : "Aktifkan jadwal"
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59]"
                          >
                            {rule.is_active ? (
                              <Pause className="h-4 w-4" strokeWidth={2.5} />
                            ) : (
                              <Play className="h-4 w-4" strokeWidth={2.5} />
                            )}
                          </button>
                        </form>

                        <form action={deleteRecurringRule}>
                          <input type="hidden" name="id" value={rule.id} />
                          <button
                            type="submit"
                            aria-label="Hapus jadwal"
                            className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B]"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function RecurringPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <RecurringContent />
    </Suspense>
  );
}
