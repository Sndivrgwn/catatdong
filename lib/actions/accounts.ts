"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { accountSchema } from "@/lib/validators/account";

export type ActionState = {
  ok?: boolean;
  error?: string;
};

export async function createAccount(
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

  const parsed = accountSchema.safeParse({
    workspace_id: formData.get("workspace_id"),
    name: formData.get("name"),
    type: formData.get("type"),
    currency: formData.get("currency") || "IDR",
    initial_balance: formData.get("initial_balance"),
    credit_limit: formData.get("credit_limit"),
    billing_day: formData.get("billing_day"),
    due_day: formData.get("due_day"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data akun tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase.from("accounts").insert(parsed.data);

  if (error) {
    console.error("[createAccount_error]", { code: error.code, userId: user.id });
    if (error.code === "23505") {
      return { ok: false, error: "Nama akun sudah digunakan di workspace ini." };
    }
    return { ok: false, error: "Gagal menambahkan akun. Silakan coba lagi." };
  }

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  return { ok: true };
}

export async function toggleArchiveAccount(
  id: string,
  nextArchived: boolean
): Promise<ActionState> {
  if (!id) {
    return { ok: false, error: "ID akun tidak valid." };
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
    .from("accounts")
    .update({ is_archived: nextArchived })
    .eq("id", id);

  if (error) {
    console.error("[toggleArchiveAccount_error]", {
      code: error.code,
      userId: user.id,
    });
    return {
      ok: false,
      error: nextArchived
        ? "Gagal mengarsipkan akun."
        : "Gagal memulihkan akun.",
    };
  }

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  return { ok: true };
}
