"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  loginWithGoogle,
  loginWithPassword,
  type AuthActionState,
} from "@/lib/actions/auth";

const initialState: AuthActionState = {};
const SHOW_GOOGLE_AUTH = false;

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    loginWithPassword,
    initialState
  );

  const errorMessage = state.error ?? initialError;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#121212]">
          Masuk ke akun
        </h1>
        <p className="mt-1 text-sm font-medium text-[#525252]">
          Masukkan email dan kata sandi kamu untuk melanjutkan.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3.5 py-2.5 text-sm font-bold text-[#121212]"
        >
          {errorMessage}
        </div>
      ) : null}

      <form action={formAction} className="space-y-4">
        {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-bold text-[#121212]"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="nama@email.com"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-sm font-bold text-[#121212]"
            >
              Kata sandi
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-bold text-[#525252] underline hover:text-[#121212]"
            >
              Lupa kata sandi?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="neo-input text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
        >
          {isPending ? "Memproses..." : "Masuk"}
        </button>
      </form>

      {SHOW_GOOGLE_AUTH ? (
        <>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t-2 border-[#121212]" />
            </div>
            <div className="relative flex justify-center text-xs font-extrabold uppercase">
              <span className="bg-white px-2 text-[#525252]">atau</span>
            </div>
          </div>

          <form action={loginWithGoogle}>
            <button
              type="submit"
              className="neo-btn neo-btn-secondary w-full py-2.5 text-sm"
            >
              Lanjutkan dengan Google
            </button>
          </form>
        </>
      ) : null}

      <p className="text-center text-sm font-medium text-[#525252]">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-extrabold text-[#121212] underline"
        >
          Daftar sekarang
        </Link>
      </p>
    </div>
  );
}
