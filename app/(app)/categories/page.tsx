import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { CategoryForm } from "@/components/forms/category-form";
import {
  CategoryList,
  type CategoryListItem,
} from "@/components/forms/category-list";
import { PageSkeleton } from "@/components/ui/page-skeleton";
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

  const categoryItems: CategoryListItem[] = (categories ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
    type: cat.type as "income" | "expense",
    color: cat.color,
    is_archived: cat.is_archived,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Kategori</h1>
        <p className="mt-0.5 text-sm font-medium text-[#525252]">
          Atur kategori pemasukan dan pengeluaran di ruang kerja kamu.
        </p>
      </div>

      <CategoryForm workspaceId={activeWorkspace.id} />

      <CategoryList categories={categoryItems} />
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
