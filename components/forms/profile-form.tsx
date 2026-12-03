"use client";

import { useActionState } from "react";
import {
  updateProfile,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = {};

export function ProfileForm({
  email,
  fullName,
  defaultCurrency,
  locale,
  timezone,
}: {
  email: string;
  fullName: string;
  defaultCurrency: string;
  locale: string;
  timezone: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateProfile,
    initialState
  );

  return (
    <form action={formAction} className="neo-card space-y-4 p-5">
      <div>
        <h2 className="text-base font-extrabold">Profil & Preferensi</h2>
        <p className="text-xs font-medium text-[#525252]">
          Atur identitas akun, mata uang utama, format angka, dan zona waktu.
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

      {state.success ? (
        <div
          role="status"
          className="rounded-md border-2 border-[#121212] bg-[#4ADE80] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.success}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="profile_email"
            className="block text-sm font-bold text-[#121212]"
          >
            Email
          </label>
          <input
            id="profile_email"
            type="email"
            value={email}
            disabled
            className="neo-input cursor-not-allowed bg-[#FAF9F6] text-sm text-[#525252]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile_name"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama lengkap
          </label>
          <input
            id="profile_name"
            name="full_name"
            type="text"
            required
            maxLength={80}
            defaultValue={fullName}
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile_currency"
            className="block text-sm font-bold text-[#121212]"
          >
            Mata uang default
          </label>
          <select
            id="profile_currency"
            name="default_currency"
            defaultValue={defaultCurrency}
            className="neo-input text-sm"
          >
            <option value="IDR">IDR — Rupiah</option>
            <option value="USD">USD — US Dollar</option>
            <option value="SGD">SGD — Singapore Dollar</option>
            <option value="EUR">EUR — Euro</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile_locale"
            className="block text-sm font-bold text-[#121212]"
          >
            Format lokal (Locale)
          </label>
          <select
            id="profile_locale"
            name="locale"
            defaultValue={locale}
            className="neo-input text-sm"
          >
            <option value="id-ID">Indonesia (id-ID — 150.000)</option>
            <option value="en-US">United States (en-US — 150,000)</option>
            <option value="en-SG">Singapore (en-SG — 150,000)</option>
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="profile_timezone"
            className="block text-sm font-bold text-[#121212]"
          >
            Zona waktu
          </label>
          <select
            id="profile_timezone"
            name="timezone"
            defaultValue={timezone}
            className="neo-input text-sm"
          >
            <option value="Asia/Jakarta">WIB — Asia/Jakarta (UTC+7)</option>
            <option value="Asia/Makassar">WITA — Asia/Makassar (UTC+8)</option>
            <option value="Asia/Jayapura">WIT — Asia/Jayapura (UTC+9)</option>
            <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        {isPending ? "Menyimpan..." : "Simpan Perubahan"}
      </button>
    </form>
  );
}
