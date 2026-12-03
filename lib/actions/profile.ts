"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validators/profile";
import type { Database } from "@/types/database.types";

export type ProfileActionState = {
  ok?: boolean;
  error?: string;
  success?: string;
};

export async function updateProfile(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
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

  const parsed = profileSchema.safeParse({
    full_name: formData.get("full_name"),
    default_currency: formData.get("default_currency"),
    locale: formData.get("locale"),
    timezone: formData.get("timezone"),
  });

  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Data profil tidak valid.";
    return { ok: false, error: firstIssue };
  }

  const { error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", user.id);

  if (error) {
    console.error("[updateProfile_error]", {
      code: error.code,
      userId: user.id,
    });
    return { ok: false, error: "Gagal memperbarui profil." };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  return { ok: true, success: "Pengaturan profil berhasil disimpan." };
}

export async function deleteOwnAccount(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== "HAPUS") {
    return {
      ok: false,
      error: 'Ketik "HAPUS" dengan huruf kapital untuk mengonfirmasi penghapusan akun.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi tidak valid. Silakan login kembali." };
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server (.env.local) untuk menghapus akun secara permanen.",
    };
  }

  const admin = createAdminClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  // Hapus user di auth.users -> otomatis cascade ke profiles, workspaces, dan seluruh data terkait
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[deleteOwnAccount_error]", { userId: user.id });
    return {
      ok: false,
      error: "Gagal menghapus akun. Silakan coba lagi beberapa saat.",
    };
  }

  await supabase.auth.signOut();
  redirect("/login");
}
