"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { recurringRuleSchema } from "@/lib/validators/recurring";
import type { ActionState } from "@/lib/actions/accounts";

function advanceIsoDate(
  isoDate: string,
  frequency: "daily" | "weekly" | "monthly" | "yearly",
  intervalCount: number
): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (frequency === "daily") date.setDate(date.getDate() + intervalCount);
  if (frequency === "weekly") date.setDate(date.getDate() + intervalCount * 7);
  if (frequency === "monthly") date.setMonth(date.getMonth() + intervalCount);
  if (frequency === "yearly")
    date.setFullYear(date.getFullYear() + intervalCount);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export async function createRecurringRule(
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

  const rawCategory = String(formData.get("category_id") ?? "").trim();
  const rawNote = String(formData.get("note") ?? "").trim();
  const rawEndDate = String(formData.get("end_date") ?? "").trim();

  const parsed = recurringRuleSchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    account_id: formData.get("account_id"),
    category_id: rawCategory || null,
    type: formData.get("type"),
    amount: formData.get("amount"),
    note: rawNote || null,
    frequency: formData.get("frequency"),
    interval_count: formData.get("interval_count") || 1,
    start_date: formData.get("start_date"),
    end_date: rawEndDate || null,
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data transaksi berulang tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("recurring_rules").insert({
    ...parsed.data,
    created_by: user.id,
    next_run_date: parsed.data.start_date,
  });

  if (error) {
    console.error("[createRecurringRule_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menyimpan aturan transaksi berulang." };
  }

  revalidatePath("/recurring");
  return { ok: true };
}

export async function toggleRecurringActive(
  id: string,
  isActive: boolean
): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID jadwal tidak valid." };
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
    .from("recurring_rules")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    console.error("[toggleRecurringActive_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal memperbarui status jadwal." };
  }

  revalidatePath("/recurring");
  return { ok: true };
}

export async function runRecurringRuleNow(id: string): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID jadwal tidak valid." };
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

  const { data: rule } = await supabase
    .from("recurring_rules")
    .select(
      "id, workspace_id, account_id, category_id, type, amount, note, frequency, interval_count, next_run_date, end_date"
    )
    .eq("id", id)
    .single();

  if (!rule) {
    return { ok: false, error: "Jadwal tidak ditemukan." };
  }

  const { error: insertError } = await supabase.from("transactions").insert({
    workspace_id: rule.workspace_id,
    created_by: user.id,
    type: rule.type,
    account_id: rule.account_id,
    category_id: rule.category_id,
    amount: Number(rule.amount),
    transaction_date: rule.next_run_date,
    note: rule.note,
    recurring_rule_id: rule.id,
  });

  if (insertError) {
    console.error("[runRecurringRuleNow_error]", {
      code: insertError.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal mencatat transaksi dari jadwal." };
  }

  const nextDate = advanceIsoDate(
    rule.next_run_date,
    rule.frequency,
    rule.interval_count
  );
  const shouldDeactivate = Boolean(rule.end_date && nextDate > rule.end_date);

  await supabase
    .from("recurring_rules")
    .update({
      next_run_date: nextDate,
      ...(shouldDeactivate ? { is_active: false } : {}),
    })
    .eq("id", rule.id);

  revalidatePath("/recurring");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
  return { ok: true };
}

export async function deleteRecurringRule(id: string): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID jadwal tidak valid." };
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
    .from("recurring_rules")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[deleteRecurringRule_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus jadwal berulang." };
  }

  revalidatePath("/recurring");
  return { ok: true };
}
