import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { Archive, RotateCcw } from "lucide-react";
import { CategoryForm } from "@/components/forms/category-form";
import { NeoBadge } from "@/components/ui/neo";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { toggleArchiveCategory } from "@/lib/actions/categories";
import { requireAuthContext } from "@/lib/queries/session";

async function CategoriesContent() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, activeWorkspace } = await requireAuthContext();

  if (!activeWorkspace) {
    return (
      <p className="text-sm font-bold text-[#525252]">
        Workspace belum tersedia.
      </p>
    );
  }

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, type, color, is_archived")
    .eq("workspace_id", activeWorkspace.id)
    .order("is_archived", { ascending: true })
    .order("name", { ascending: true });

  const all = categories ?? [];
  const expenseActive = all.filter(
    (c) => c.type === "expense" && !c.is_archived
  );
  const incomeActive = all.filter((c) => c.type === "income" && !c.is_archived);
  const archived = all.filter((c) => c.is_archived);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Kategori</h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Atur kategori pemasukan dan pengeluaran di ruang kerja kamu.
        </p>
      </div>

      <CategoryForm workspaceId={activeWorkspace.id} />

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
                <form action={toggleArchiveCategory}>
                  <input type="hidden" name="id" value={cat.id} />
                  <input type="hidden" name="is_archived" value="true" />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] hover:text-[#121212]"
                  >
                    <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Arsipkan
                  </button>
                </form>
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
                <form action={toggleArchiveCategory}>
                  <input type="hidden" name="id" value={cat.id} />
                  <input type="hidden" name="is_archived" value="true" />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525252] hover:text-[#121212]"
                  >
                    <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Arsipkan
                  </button>
                </form>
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
              <form
                key={cat.id}
                action={toggleArchiveCategory}
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#121212] bg-[#FAF9F6] px-3 py-1 text-xs font-bold"
              >
                <span className="text-[#525252]">
                  {cat.name} ({cat.type === "income" ? "Masuk" : "Keluar"})
                </span>
                <input type="hidden" name="id" value={cat.id} />
                <input type="hidden" name="is_archived" value="false" />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 text-[#121212] underline"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                  Pulihkan
                </button>
              </form>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <CategoriesContent />
    </Suspense>
  );
}
