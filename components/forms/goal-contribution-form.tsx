"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addGoalContribution } from "@/lib/actions/goals";
import type { ActionState } from "@/lib/actions/accounts";
import { CurrencyInput } from "@/components/forms/currency-input";
import { getTodayIsoDate } from "@/lib/money";

const initialState: ActionState = {};

export function GoalContributionForm({
  workspaceId,
  goalId,
  currency = "IDR",
  locale = "id-ID",
}: {
  workspaceId: string;
  goalId: string;
  currency?: string;
  locale?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    addGoalContribution,
    initialState
  );
  const [direction, setDirection] = useState<"deposit" | "withdraw">("deposit");
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="mt-4 space-y-3 border-t-2 border-[#121212]/15 pt-4"
    >
      <input type="hidden" name="workspace_id" value={workspaceId} />
      <input type="hidden" name="goal_id" value={goalId} />
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="contributed_on" value={getTodayIsoDate()} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-1.5 text-xs font-bold text-[#121212]"
        >
          {state.error}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="inline-flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setDirection("deposit")}
            className={`flex-1 rounded-md border-2 border-[#121212] px-2.5 py-1.5 text-xs font-bold sm:flex-none ${
              direction === "deposit" ? "bg-[#4ADE80]" : "bg-white"
            }`}
          >
            + Tambah
          </button>
          <button
            type="button"
            onClick={() => setDirection("withdraw")}
            className={`flex-1 rounded-md border-2 border-[#121212] px-2.5 py-1.5 text-xs font-bold sm:flex-none ${
              direction === "withdraw" ? "bg-[#FF6B6B]" : "bg-white"
            }`}
          >
            - Tarik
          </button>
        </div>

        <div className="flex-1">
          <CurrencyInput
            key={resetKey}
            id={`contrib_${goalId}`}
            name="amount"
            required
            currency={currency}
            locale={locale}
            placeholder="250.000"
          />
        </div>

        <input
          name="note"
          type="text"
          maxLength={200}
          placeholder="Catatan (opsional)"
          className="neo-input text-sm sm:w-44"
        />

        <button
          type="submit"
          disabled={isPending}
          className="neo-btn neo-btn-primary shrink-0 px-4 py-2 text-xs"
        >
          {isPending ? "..." : "Catat"}
        </button>
      </div>
    </form>
  );
}
