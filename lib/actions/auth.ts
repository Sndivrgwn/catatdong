"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ratelimitAuth } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  success?: string;
};

function getSafeRedirectPath(rawNext: FormDataEntryValue | null): string {
  if (
    typeof rawNext !== "string" ||
    !rawNext.startsWith("/") ||
    rawNext.startsWith("//")
  ) {
    return "/dashboard";
  }
  return rawNext;
}

async function getOrigin(): Promise<string> {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_SITE_URL
  ) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }

  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin.replace(/\/+$/, "");
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  return `${proto}://${host}`;
}

async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return h.get("x-real-ip") ?? "local";
}

export async function loginWithPassword(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { success } = await ratelimitAuth.limit(`login:${await getClientIp()}`);
  if (!success) {
    return { error: "Terlalu banyak percobaan login. Coba lagi dalam 1 menit." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = getSafeRedirectPath(formData.get("next"));

  if (!email || !password) {
    return { error: "Email dan kata sandi wajib diisi." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "Email atau kata sandi tidak valid." };
  }

  redirect(next);
}

export async function registerWithPassword(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { success } = await ratelimitAuth.limit(`register:${await getClientIp()}`);
  if (!success) {
    return { error: "Terlalu banyak percobaan pendaftaran. Coba lagi sesaat lagi." };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!fullName || fullName.length > 80) {
    return { error: "Nama lengkap wajib diisi (maksimal 80 karakter)." };
  }
  if (!email) {
    return { error: "Alamat email wajib diisi." };
  }
  if (password.length < 8) {
    return { error: "Kata sandi minimal 8 karakter." };
  }
  if (password !== confirmPassword) {
    return { error: "Konfirmasi kata sandi tidak cocok." };
  }

  const supabase = await createClient();
  const origin = await getOrigin();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error) {
    console.error("[registerWithPassword_error]", {
      code: error.code,
      status: error.status,
      message: error.message,
    });

    if (
      error.code === "over_email_send_rate_limit" ||
      error.status === 429
    ) {
      return {
        error:
          "Batas pengiriman email verifikasi Supabase tercapai. Tunggu beberapa saat atau gunakan Custom SMTP / nonaktifkan Confirm Email sementara saat testing.",
      };
    }

    if (error.code === "user_already_exists") {
      return {
        error: "Alamat email ini sudah terdaftar. Silakan langsung masuk.",
      };
    }

    if (error.code === "weak_password") {
      return {
        error:
          "Kata sandi terlalu lemah. Gunakan kombinasi huruf besar, kecil, angka, dan simbol.",
      };
    }

    if (error.code === "email_address_invalid") {
      return {
        error: "Format atau domain email tidak valid.",
      };
    }

    return {
      error:
        process.env.NODE_ENV === "development"
          ? `Pendaftaran gagal: ${error.message}`
          : "Pendaftaran gagal. Pastikan email valid dan kata sandi cukup kuat.",
    };
  }

  // Jika verifikasi email nonaktif di dev, session langsung tersedia
  if (data.session) {
    redirect("/dashboard");
  }

  return {
    success:
      "Pendaftaran berhasil! Silakan periksa inbox email kamu untuk memverifikasi akun sebelum login.",
  };
}

export async function loginWithGoogle() {
  const supabase = await createClient();
  const origin = await getOrigin();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  });

  if (error || !data.url) {
    redirect("/login?error=oauth_failed");
  }

  redirect(data.url);
}

export async function requestPasswordReset(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const { success } = await ratelimitAuth.limit(`reset:${await getClientIp()}`);
  if (!success) {
    return { error: "Terlalu banyak permintaan reset. Coba lagi dalam 1 menit." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) {
    return { error: "Masukkan alamat email kamu." };
  }

  const supabase = await createClient();
  const origin = await getOrigin();

  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  // Selalu kembalikan pesan generik untuk mencegah email enumeration
  return {
    success:
      "Jika email tersebut terdaftar, tautan untuk mengatur ulang kata sandi telah dikirim ke inbox kamu.",
  };
}

export async function updatePassword(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (password.length < 8) {
    return { error: "Kata sandi baru minimal 8 karakter." };
  }
  if (password !== confirmPassword) {
    return { error: "Konfirmasi kata sandi tidak cocok." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi reset kata sandi tidak valid atau sudah kedaluwarsa." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "Gagal memperbarui kata sandi. Silakan coba lagi." };
  }

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
