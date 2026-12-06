"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import {
  goalContributionSchema,
  goalSchema,
} from "@/lib/validators/goal";
import type { ActionState } from "@/lib/actions/accounts";

export async function createGoal(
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

  const rawDate = String(formData.get("target_date") ?? "").trim();

  const parsed = goalSchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    name: formData.get("name"),
    target_amount: formData.get("target_amount"),
    target_date: rawDate || null,
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data tujuan tabungan tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("goals").insert(parsed.data);

  if (error) {
    console.error("[createGoal_error]", { code: error.code, userId: user.id });
    return { ok: false, error: "Gagal menambahkan tujuan tabungan." };
  }

  revalidatePath("/goals");
  return { ok: true };
}

export async function addGoalContribution(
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

  const rawNote = String(formData.get("note") ?? "").trim();

  const parsed = goalContributionSchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    goal_id: formData.get("goal_id"),
    direction: formData.get("direction") || "deposit",
    amount: formData.get("amount"),
    contributed_on: formData.get("contributed_on"),
    note: rawNote || null,
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data kontribusi tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const signedAmount =
    parsed.data.direction === "withdraw"
      ? -parsed.data.amount
      : parsed.data.amount;

  const { error } = await supabase.from("goal_contributions").insert({
    workspace_id: parsed.data.workspace_id,
    goal_id: parsed.data.goal_id,
    created_by: user.id,
    amount: signedAmount,
    contributed_on: parsed.data.contributed_on,
    note: parsed.data.note ?? null,
  });

  if (error) {
    console.error("[addGoalContribution_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal mencatat kontribusi tabungan." };
  }

  revalidatePath("/goals");
  return { ok: true };
}

export async function toggleGoalCompleted(
  id: string,
  isCompleted: boolean
): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID tujuan tidak valid." };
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
    .from("goals")
    .update({ is_completed: isCompleted })
    .eq("id", id);

  if (error) {
    console.error("[toggleGoalCompleted_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal memperbarui status tujuan." };
  }

  revalidatePath("/goals");
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID tujuan tidak valid." };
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

  const { error } = await supabase.from("goals").delete().eq("id", id);

  if (error) {
    console.error("[deleteGoal_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus tujuan tabungan." };
  }

  revalidatePath("/goals");
  return { ok: true };
}
