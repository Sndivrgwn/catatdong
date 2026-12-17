import { cache } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Deduplikasi per-request dengan React `cache()`:
 * Menggunakan `getClaims()` agar verifikasi JWT dilakukan lokal via JWKS
 * tanpa round-trip tambahan ke server Supabase Auth pada setiap navigasi.
 */
export const requireAuthContext = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  const user = {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };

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
        .select("id, name, type, currency, billing_day, due_day")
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

/**
 * Data serializable untuk AppShell dengan `'use cache: private'` agar
 * layout shell di-prefetch & di-cache per sesi di Client Router Cache.
 */
export async function getAppShellData() {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { user, profile, activeWorkspace } = await requireAuthContext();
  const displayName = profile?.full_name || user.email || "Pengguna";

  const { accounts, categories } = activeWorkspace
    ? await getActiveAccountsAndCategories(activeWorkspace.id)
    : { accounts: [], categories: [] };

  return {
    displayName,
    email: user.email ?? "",
    locale: profile?.locale ?? "id-ID",
    activeWorkspace: activeWorkspace
      ? { id: activeWorkspace.id, name: activeWorkspace.name }
      : null,
    accounts,
    categories,
  };
}
