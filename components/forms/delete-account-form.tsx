"use client";

import { useActionState } from "react";
import {
  deleteOwnAccount,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = {};

export function DeleteAccountForm() {
  const [state, formAction, isPending] = useActionState(
    deleteOwnAccount,
    initialState
  );

  return (
    <form
      action={formAction}
      className="neo-card space-y-4 bg-[#FFF0F0] p-5"
    >
      <div>
        <h2 className="text-base font-extrabold text-[#121212]">
          Zona Berbahaya — Hapus Akun Permanen
        </h2>
        <p className="mt-1 text-xs font-medium text-[#525252]">
          Menghapus akun akan menghapus permanen profil, workspace pribadi,
          akun/dompet, kategori, anggaran, dan seluruh riwayat transaksi kamu.
          Tindakan ini tidak dapat dibatalkan.
        </p>
      </div>

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor="delete_confirmation"
            className="block text-xs font-bold text-[#121212]"
          >
            Ketik <strong>HAPUS</strong> untuk konfirmasi
          </label>
          <input
            id="delete_confirmation"
            name="confirmation"
            type="text"
            required
            placeholder="HAPUS"
            className="neo-input w-48 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-danger px-4 py-2 text-sm"
        >
          {isPending ? "Menghapus..." : "Hapus Akun Permanen"}
        </button>
      </div>
    </form>
  );
}
