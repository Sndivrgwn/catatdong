"use client";

import { useMemo } from "react";
import { Archive, RotateCcw } from "lucide-react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { NeoBadge } from "@/components/ui/neo";
import { useToast } from "@/components/ui/toast-provider";

export type CategoryListItem = {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string | null;
  is_archived: boolean;
};

export function CategoryList({
  categories,
}: {
  categories: CategoryListItem[];
}) {
  const { toast } = useToast();
  const { mutations, enqueue } = useOptimisticStore();

  const optimisticCategories = useMemo(() => {
    const map = new Map<string, CategoryListItem>(
      categories.map((c) => [c.id, c])
    );

    for (const m of mutations) {
      const p = m.payload;
      if (p.kind === "category:create") {
        if (!map.has(p.data.id)) {
          map.set(p.data.id, {
            id: p.data.id,
            name: p.data.name,
            type: p.data.type,
            color: p.data.color,
            is_archived: p.data.is_archived,
          });
        }
      } else if (p.kind === "category:toggle_archive") {
        const existing = map.get(p.id);
        if (existing) {
          map.set(p.id, { ...existing, is_archived: p.is_archived });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [categories, mutations]);

  const expenseActive = optimisticCategories.filter(
    (c) => c.type === "expense" && !c.is_archived
  );
  const incomeActive = optimisticCategories.filter(
    (c) => c.type === "income" && !c.is_archived
  );
  const archived = optimisticCategories.filter((c) => c.is_archived);

  function handleToggleArchive(cat: CategoryListItem, nextArchived: boolean) {
    enqueue({
      kind: "category:toggle_archive",
      id: cat.id,
      is_archived: nextArchived,
    });
    toast({
      message: nextArchived
        ? `Kategori "${cat.name}" diarsipkan`
        : `Kategori "${cat.name}" dipulihkan`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="neo-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Pengeluaran
            </h2>
            <NeoBadge variant="expense">{expenseActive.length}</NeoBadge>
          </div>
          <ul className="divide-y-2 divide-[#121212]/15">
            {expenseActive.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full border-2 border-[#121212]"
                    style={{ backgroundColor: cat.color ?? "#FF6B6B" }}
                  />
                  <span className="font-bold">{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(cat, true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] hover:text-[#121212]"
                >
                  <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Arsipkan
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="neo-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Pemasukan
            </h2>
            <NeoBadge variant="income">{incomeActive.length}</NeoBadge>
          </div>
          <ul className="divide-y-2 divide-[#121212]/15">
            {incomeActive.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full border-2 border-[#121212]"
                    style={{ backgroundColor: cat.color ?? "#4ADE80" }}
                  />
                  <span className="font-bold">{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(cat, true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] hover:text-[#121212]"
                >
                  <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Arsipkan
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {archived.length > 0 ? (
        <section className="space-y-3 rounded-lg border-2 border-dashed border-[#121212] bg-white p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
            Diarsipkan ({archived.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {archived.map((cat) => (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#121212] bg-[#FAF9F6] px-3 py-1 text-xs font-bold"
              >
                <span className="text-[#525252]">
                  {cat.name} ({cat.type === "income" ? "Masuk" : "Keluar"})
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(cat, false)}
                  className="inline-flex items-center gap-1 text-[#121212] underline"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                  Pulihkan
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
