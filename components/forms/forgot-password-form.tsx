"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordReset,
  type AuthActionState,
} from "@/lib/actions/auth";

const initialState: AuthActionState = {};

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    requestPasswordReset,
    initialState
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#121212]">
          Lupa kata sandi
        </h1>
        <p className="mt-1 text-sm font-medium text-[#525252]">
          Masukkan email terdaftar untuk menerima tautan reset kata sandi.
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

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
        >
          {isPending ? "Mengirim..." : "Kirim tautan reset"}
        </button>
      </form>

      <p className="text-center text-sm font-medium text-[#525252]">
        Ingat kata sandi?{" "}
        <Link href="/login" className="font-extrabold text-[#121212] underline">
          Kembali ke login
        </Link>
      </p>
    </div>
  );
}
