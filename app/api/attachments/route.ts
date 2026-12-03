import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MAX_RECEIPT_BYTES,
  validateReceiptBytes,
} from "@/lib/security/file-validator";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sesi tidak valid. Silakan login kembali." },
      { status: 401 }
    );
  }

  const { success } = await ratelimitMutation.limit(`upload:${user.id}`);
  if (!success) {
    return NextResponse.json(
      { ok: false, error: "Terlalu banyak permintaan unggahan. Coba sesaat lagi." },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const workspaceId = String(formData.get("workspace_id") ?? "").trim();
  const transactionId = String(formData.get("transaction_id") ?? "").trim();

  if (
    !uuidSchema.safeParse(workspaceId).success ||
    !uuidSchema.safeParse(transactionId).success
  ) {
    return NextResponse.json(
      { ok: false, error: "Workspace atau transaksi tidak valid." },
      { status: 400 }
    );
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Pilih file foto atau PDF struk terlebih dahulu." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_RECEIPT_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Ukuran file harus maksimal 5 MB." },
      { status: 400 }
    );
  }

  // Pastikan transaksi ada di workspace target (RLS memverifikasi akses user)
  const { data: tx } = await supabase
    .from("transactions")
    .select("id")
    .eq("id", transactionId)
    .eq("workspace_id", workspaceId)
    .single();

  if (!tx) {
    return NextResponse.json(
      { ok: false, error: "Transaksi tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const validated = validateReceiptBytes(bytes);

  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error },
      { status: 400 }
    );
  }

  const storagePath = `${workspaceId}/${transactionId}/${crypto.randomUUID()}.${validated.ext}`;

  const { error: uploadError } = await supabase.storage
    .from("receipts")
    .upload(storagePath, bytes, {
      contentType: validated.mimeType,
      upsert: false,
    });

  if (uploadError) {
    console.error("[uploadReceipt_storage_error]", {
      userId: user.id,
      message: uploadError.message,
    });
    return NextResponse.json(
      {
        ok: false,
        error:
          "Gagal mengunggah struk ke Storage. Pastikan migration 0005 bucket `receipts` sudah dijalankan.",
      },
      { status: 500 }
    );
  }

  const { error: dbError } = await supabase.from("attachments").insert({
    workspace_id: workspaceId,
    transaction_id: transactionId,
    uploaded_by: user.id,
    storage_path: storagePath,
    mime_type: validated.mimeType,
    size_bytes: bytes.byteLength,
  });

  if (dbError) {
    // Rollback objek storage jika insert metadata gagal
    await supabase.storage.from("receipts").remove([storagePath]);
    console.error("[uploadReceipt_db_error]", {
      code: dbError.code,
      userId: user.id,
    });
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan metadata lampiran." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
