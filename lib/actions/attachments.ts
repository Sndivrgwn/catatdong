"use server";

import { revalidatePath } from "next/cache";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

export async function deleteAttachment(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "").trim();
  const transactionId = String(formData.get("transaction_id") ?? "").trim();
  if (!id || !transactionId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { success } = await ratelimitMutation.limit(user.id);
  if (!success) return;

  const { data: existing } = await supabase
    .from("attachments")
    .select("id, storage_path")
    .eq("id", id)
    .single();

  if (!existing) return;

  const { error } = await supabase.from("attachments").delete().eq("id", id);
  if (error) {
    console.error("[deleteAttachment_error]", {
      code: error.code,
      userId: user.id,
    });
    return;
  }

  await supabase.storage.from("receipts").remove([existing.storage_path]);
  revalidatePath(`/transactions/${transactionId}`);
}
