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

export async function deleteBudget(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase.from("budgets").delete().eq("id", id);

  if (error) {
    console.error("[deleteBudget_error]", {
      code: error.code,
      userId: user.id,
    });
    return;
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
}

export async function copyPreviousMonthBudgets(
  formData: FormData
): Promise<void> {
  const workspaceId = String(formData.get("workspace_id") ?? "").trim();
  const targetPeriod = String(formData.get("target_period") ?? "").trim();
  const sourcePeriod = String(formData.get("source_period") ?? "").trim();

  if (
    !workspaceId ||
    !/^\d{4}-\d{2}-01$/.test(targetPeriod) ||
    !/^\d{4}-\d{2}-01$/.test(sourcePeriod)
  ) {
    return;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { success } = await ratelimitMutation.limit(user.id);
  if (!success) return;

  const { data: prevBudgets } = await supabase
    .from("budgets")
    .select("category_id, amount")
    .eq("workspace_id", workspaceId)
    .eq("period", sourcePeriod);

  if (!prevBudgets || prevBudgets.length === 0) return;

  const rows = prevBudgets.map((b) => ({
    workspace_id: workspaceId,
    category_id: b.category_id,
    period: targetPeriod,
    amount: Number(b.amount),
  }));

  await supabase.from("budgets").upsert(rows, {
    onConflict: "workspace_id,category_id,period",
  });

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
}
