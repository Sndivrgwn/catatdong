"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/lib/actions/auth";

export function LogoutCard() {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="neo-card flex flex-wrap items-center justify-between gap-4 bg-white p-5">
      <div>
        <h2 className="text-base font-extrabold text-[#121212]">Sesi Akun</h2>
        <p className="mt-1 text-xs font-medium text-[#525252]">
          Keluar dari sesi aktif di perangkat ini. Kamu bisa masuk kembali kapan
          saja.
        </p>
      </div>

      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            await logout();
          });
        }}
        className="neo-btn neo-btn-secondary px-4 py-2 text-sm"
      >
        <LogOut className="h-4 w-4" strokeWidth={2.5} />
        {isPending ? "Keluar..." : "Keluar"}
      </button>
    </div>
  );
}
