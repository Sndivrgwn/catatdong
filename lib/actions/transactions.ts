"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { transactionSchema } from "@/lib/validators/transaction";
import type { ActionState } from "@/lib/actions/accounts";

const bulkIdsSchema = z.array(z.string().uuid()).min(1).max(100);

function extractTransactionInput(formData: FormData) {
  const type = String(formData.get("type") ?? "expense");
  const rawToAccount = String(formData.get("to_account_id") ?? "").trim();
  const rawCategory = String(formData.get("category_id") ?? "").trim();
  const rawPayee = String(formData.get("payee") ?? "").trim();
  const rawNote = String(formData.get("note") ?? "").trim();

  return {
    workspace_id: formData.get("workspace_id"),
    type,
    account_id: formData.get("account_id"),
    to_account_id: type === "transfer" ? rawToAccount || null : null,
    category_id: type === "transfer" ? null : rawCategory || null,
    amount: formData.get("amount"),
    transaction_date: formData.get("transaction_date"),
    payee: rawPayee || null,
    note: rawNote || null,
  };
}

export async function createTransaction(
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
    return {
      ok: false,
      error: "Terlalu banyak permintaan. Coba sesaat lagi.",
    };
  }

  const parsed = transactionSchema.safeParse(extractTransactionInput(formData));
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("transactions").insert({
    ...parsed.data,
    created_by: user.id,
  });

  if (error) {
    console.error("[createTransaction_error]", {
      code: error.code,
      userId: user.id,
    });
    if (error.message?.includes("Cross-currency")) {
      return {
        ok: false,
        error: "Transfer antar mata uang berbeda belum didukung di Fase 1.",
      };
    }
    return {
      ok: false,
      error: "Gagal menyimpan transaksi. Periksa kembali data akun dan kategori.",
    };
  }

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
  revalidatePath("/reports");
  return { ok: true };
}

export async function updateTransaction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "ID transaksi tidak valid." };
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
    return {
      ok: false,
      error: "Terlalu banyak permintaan. Coba sesaat lagi.",
    };
  }

  const parsed = transactionSchema.safeParse(extractTransactionInput(formData));
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase
    .from("transactions")
    .update({
      type: parsed.data.type,
      account_id: parsed.data.account_id,
      to_account_id: parsed.data.to_account_id ?? null,
      category_id: parsed.data.category_id ?? null,
      amount: parsed.data.amount,
      transaction_date: parsed.data.transaction_date,
      payee: parsed.data.payee ?? null,
      note: parsed.data.note ?? null,
    })
    .eq("id", id);

  if (error) {
    console.error("[updateTransaction_error]", {
      code: error.code,
      userId: user.id,
    });
    if (error.message?.includes("Cross-currency")) {
      return {
        ok: false,
        error: "Transfer antar mata uang berbeda belum didukung di Fase 1.",
      };
    }
    return {
      ok: false,
      error: "Gagal memperbarui transaksi. Periksa kembali data akun dan kategori.",
    };
  }

  revalidatePath("/transactions");
  revalidatePath(`/transactions/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
  redirect("/transactions");
}

export async function deleteTransactionById(id: string): Promise<ActionState> {
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "ID transaksi tidak valid." };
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
    return {
      ok: false,
      error: "Terlalu banyak permintaan. Coba sesaat lagi.",
    };
  }

  const { error } = await supabase.from("transactions").delete().eq("id", id);

  if (error) {
    console.error("[deleteTransaction_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus transaksi." };
  }

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
  revalidatePath("/reports");
  return { ok: true };
}

export async function deleteTransaction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await deleteTransactionById(id);
}

export async function bulkDeleteTransactions(
  ids: string[]
): Promise<ActionState> {
  const parsedIds = bulkIdsSchema.safeParse(ids);
  if (!parsedIds.success) {
    return { ok: false, error: "Pilih minimal satu transaksi yang valid." };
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
    return {
      ok: false,
      error: "Terlalu banyak permintaan. Coba sesaat lagi.",
    };
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .in("id", parsedIds.data);

  if (error) {
    console.error("[bulkDeleteTransactions_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus transaksi terpilih." };
  }

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/budgets");
  revalidatePath("/reports");
  return { ok: true };
}
