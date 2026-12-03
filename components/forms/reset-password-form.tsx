"use client";

import { useActionState } from "react";
import { updatePassword, type AuthActionState } from "@/lib/actions/auth";

const initialState: AuthActionState = {};

export function ResetPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    updatePassword,
    initialState
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#121212]">
          Atur ulang kata sandi
        </h1>
        <p className="mt-1 text-sm font-medium text-[#525252]">
          Masukkan kata sandi baru untuk akun kamu.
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

      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-bold text-[#121212]"
          >
            Kata sandi baru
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
            Konfirmasi kata sandi baru
          </label>
          <input
            id="confirm_password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Ulangi kata sandi baru"
            className="neo-input text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
        >
          {isPending ? "Menyimpan..." : "Simpan kata sandi baru"}
        </button>
      </form>
    </div>
  );
}
