"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { budgetSchema } from "@/lib/validators/budget";
import type { ActionState } from "@/lib/actions/accounts";

export async function upsertBudget(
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

  const parsed = budgetSchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    category_id: formData.get("category_id"),
    period: formData.get("period"),
    amount: formData.get("amount"),
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data anggaran tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("budgets").upsert(parsed.data, {
    onConflict: "workspace_id,category_id,period",
  });

  if (error) {
    console.error("[upsertBudget_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menyimpan anggaran. Silakan coba lagi." };
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteBudget(id: string): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID anggaran tidak valid." };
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

  const { error } = await supabase.from("budgets").delete().eq("id", id);

  if (error) {
    console.error("[deleteBudget_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus anggaran." };
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function copyPreviousMonthBudgets(input: {
  workspaceId: string;
  sourcePeriod: string;
  targetPeriod: string;
}): Promise<ActionState & { copiedCount?: number }> {
  const { workspaceId, sourcePeriod, targetPeriod } = input;

  if (
    !workspaceId ||
    !/^\d{4}-\d{2}-01$/.test(targetPeriod) ||
    !/^\d{4}-\d{2}-01$/.test(sourcePeriod)
  ) {
    return { ok: false, error: "Periode anggaran tidak valid." };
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

  const { data: prevBudgets, error: fetchError } = await supabase
    .from("budgets")
    .select("category_id, amount")
    .eq("workspace_id", workspaceId)
    .eq("period", sourcePeriod);

  if (fetchError) {
    return { ok: false, error: "Gagal memuat anggaran bulan lalu." };
  }

  if (!prevBudgets || prevBudgets.length === 0) {
    return {
      ok: false,
      error: "Tidak ada anggaran di bulan sebelumnya untuk disalin.",
    };
  }

  const rows = prevBudgets.map((b) => ({
    workspace_id: workspaceId,
    category_id: b.category_id,
    period: targetPeriod,
    amount: Number(b.amount),
  }));

  const { error: upsertError } = await supabase.from("budgets").upsert(rows, {
    onConflict: "workspace_id,category_id,period",
  });

  if (upsertError) {
    return { ok: false, error: "Gagal menyalin anggaran bulan lalu." };
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { ok: true, copiedCount: rows.length };
}
