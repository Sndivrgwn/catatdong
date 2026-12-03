import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Deduplikasi per-request dengan React `cache()`:
 * Meskipun dipanggil di layout.tsx dan page.tsx dalam 1 request yang sama,
 * query `getUser()`, `profiles`, dan `workspaces` hanya dieksekusi SEKALI.
 */
export const requireAuthContext = cache(async () => {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: profile, error: profileError },
    { data: workspaces, error: workspacesError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, default_currency, locale, timezone")
      .eq("id", user.id)
      .single(),
    supabase
      .from("workspaces")
      .select("id, name, is_personal, owner_id")
      .order("is_personal", { ascending: false })
      .order("created_at", { ascending: true }),
  ]);

  if (profileError) {
    console.error("[requireAuthContext:profile_error]", {
      code: profileError.code,
      message: profileError.message,
    });
  }
  if (workspacesError) {
    console.error("[requireAuthContext:workspaces_error]", {
      code: workspacesError.code,
      message: workspacesError.message,
    });
  }

  const activeWorkspace = workspaces?.[0] ?? null;

  return {
    supabase,
    user,
    profile,
    workspaces: workspaces ?? [],
    activeWorkspace,
  };
});

/**
 * Cache per-request untuk daftar akun & kategori aktif yang dipakai
 * bersamaan oleh AppShell (QuickAddModal) dan halaman-halaman di dalamnya.
 */
export const getActiveAccountsAndCategories = cache(
  async (workspaceId: string) => {
    const { supabase } = await requireAuthContext();
    const [{ data: accounts }, { data: categories }] = await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, currency")
        .eq("workspace_id", workspaceId)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true }),
      supabase
        .from("categories")
        .select("id, name, type, color")
        .eq("workspace_id", workspaceId)
        .eq("is_archived", false)
        .order("name", { ascending: true }),
    ]);

    return {
      accounts: accounts ?? [],
      categories: categories ?? [],
    };
  }
);
