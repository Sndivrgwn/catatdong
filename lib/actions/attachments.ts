"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

import type { ActionState } from "@/lib/actions/accounts";

export async function deleteAttachment(
  id: string,
  transactionId: string
): Promise<ActionState> {
  const cleanId = id.trim();
  const cleanTxId = transactionId.trim();
  if (!cleanId || !cleanTxId) {
    return { ok: false, error: "ID lampiran tidak valid." };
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

  const { data: existing } = await supabase
    .from("attachments")
    .select("id, storage_path")
    .eq("id", cleanId)
    .single();

  if (!existing) {
    return { ok: false, error: "Lampiran tidak ditemukan." };
  }

  const { error } = await supabase
    .from("attachments")
    .delete()
    .eq("id", cleanId);
  if (error) {
    console.error("[deleteAttachment_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal menghapus lampiran." };
  }

  await supabase.storage.from("receipts").remove([existing.storage_path]);
  revalidatePath(`/transactions/${cleanTxId}`);
  return { ok: true };
}
