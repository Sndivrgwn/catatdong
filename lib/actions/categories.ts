"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { categorySchema } from "@/lib/validators/category";
import type { ActionState } from "@/lib/actions/accounts";

export async function createCategory(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi tidak valid. Silakan login kembali." };
  }

  const { success } = await ratelimitMutation.limit(user.id);
  if (!success) {
    return { ok: false, error: "Terlalu banyak permintaan. Coba sesaat lagi." };
  }

  const rawColor = String(formData.get("color") ?? "").trim();

  const parsed = categorySchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    name: formData.get("name"),
    type: formData.get("type"),
    color: rawColor || null,
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data kategori tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("categories").insert(parsed.data);

  if (error) {
    console.error("[createCategory_error]", {
      code: error.code,
      userId: user.id,
    });
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Kategori dengan nama dan tipe tersebut sudah ada.",
      };
    }
    return { ok: false, error: "Gagal menambahkan kategori." };
  }

  revalidatePath("/categories");
  revalidatePath("/transactions");
  return { ok: true };
}

export async function toggleArchiveCategory(
  id: string,
  nextArchived: boolean
): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID kategori tidak valid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Sesi tidak valid. Silakan login kembali." };
  }

  const { success } = await ratelimitMutation.limit(user.id);
  if (!success) {
    return { ok: false, error: "Terlalu banyak permintaan. Coba sesaat lagi." };
  }

  const { error } = await supabase
    .from("categories")
    .update({ is_archived: nextArchived })
    .eq("id", id);

  if (error) {
    console.error("[toggleArchiveCategory_error]", {
      code: error.code,
      userId: user.id,
    });
    return {
      ok: false,
      error: nextArchived
        ? "Gagal mengarsipkan kategori."
        : "Gagal memulihkan kategori.",
    };
  }

  revalidatePath("/categories");
  revalidatePath("/transactions");
  return { ok: true };
}
