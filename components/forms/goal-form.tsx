"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createGoal } from "@/lib/actions/goals";
import type { ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";

const initialState: ActionState = {};

export function GoalForm({
  workspaceId,
  currency = "IDR",
  locale = "id-ID",
}: {
  workspaceId: string;
  currency?: string;
  locale?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createGoal,
    initialState
  );
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="neo-card space-y-4 p-5">
      <div>
        <h2 className="text-base font-extrabold">Buat Tujuan Tabungan Baru</h2>
        <p className="text-xs font-medium text-[#525252]">
          Pelacakan tabungan virtual (terpisah dari saldo riil akun).
        </p>
      </div>

      <input type="hidden" name="workspace_id" value={workspaceId} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="goal_name"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama tujuan
          </label>
          <input
            id="goal_name"
            name="name"
            type="text"
            required
            maxLength={60}
            placeholder="Mis. Dana Darurat, Liburan"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="goal_target"
            className="block text-sm font-bold text-[#121212]"
          >
            Target nominal
          </label>
          <CurrencyInput
            key={resetKey}
            id="goal_target"
            name="target_amount"
            required
            currency={currency}
            locale={locale}
            placeholder="10.000.000"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="goal_date"
            className="block text-sm font-bold text-[#121212]"
          >
            Target tanggal (opsional)
          </label>
          <input
            id="goal_date"
            name="target_date"
            type="date"
            className="neo-input text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary w-full px-5 py-2.5 text-sm sm:w-auto"
      >
        {isPending ? "Menyimpan..." : "Buat Tujuan Tabungan"}
      </button>
    </form>
  );
}
