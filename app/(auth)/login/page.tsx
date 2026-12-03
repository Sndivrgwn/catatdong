import { Suspense } from "react";
import { LoginForm } from "@/components/forms/login-form";

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "Tautan verifikasi atau login tidak valid / sudah kedaluwarsa. Silakan coba lagi.",
  oauth_failed: "Gagal menghubungkan dengan Google. Silakan coba lagi.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const initialError = params.error
    ? (ERROR_MESSAGES[params.error] ?? "Terjadi kesalahan autentikasi.")
    : undefined;

  return <LoginForm nextPath={params.next} initialError={initialError} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-center text-sm text-zinc-500">
          Memuat halaman login...
        </div>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
