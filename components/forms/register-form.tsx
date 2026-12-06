"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  loginWithGoogle,
  registerWithPassword,
  type AuthActionState,
} from "@/lib/actions/auth";

const initialState: AuthActionState = {};
const SHOW_GOOGLE_AUTH = false;

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerWithPassword,
    initialState
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#121212]">
          Buat akun baru
        </h1>
        <p className="mt-1 text-sm font-medium text-[#525252]">
          Workspace pribadi dan kategori bawaan akan dibuat otomatis untukmu.
        </p>
      </div>

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3.5 py-2.5 text-sm font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      {state.success ? (
        <div
          role="status"
          className="rounded-md border-2 border-[#121212] bg-[#4ADE80] px-3.5 py-2.5 text-sm font-bold text-[#121212]"
        >
          {state.success}
        </div>
      ) : null}

      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="full_name"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama lengkap
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            required
            maxLength={80}
            placeholder="Budi Santoso"
            className="neo-input text-sm"
          />
        </div>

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
          <label
            htmlFor="password"
            className="block text-sm font-bold text-[#121212]"
          >
            Kata sandi
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Minimal 8 karakter"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm_password"
            className="block text-sm font-bold text-[#121212]"
          >
            Konfirmasi kata sandi
          </label>
          <input
            id="confirm_password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Ulangi kata sandi"
            className="neo-input text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
        >
          {isPending ? "Mendaftarkan..." : "Daftar"}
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
              Daftar dengan Google
            </button>
          </form>
        </>
      ) : null}

      <p className="text-center text-sm font-medium text-[#525252]">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-extrabold text-[#121212] underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
