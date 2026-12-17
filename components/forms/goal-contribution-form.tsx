"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, getTodayIsoDate } from "@/lib/money";
import { generateClientUuid } from "@/lib/optimistic/storage";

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
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();

  const [direction, setDirection] = useState<"deposit" | "withdraw">("deposit");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const rawAmount = String(formData.get("amount") ?? "").trim();
    const amount = Number(rawAmount);
    const note = String(formData.get("note") ?? "").trim() || null;

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nominal kontribusi harus lebih dari 0.");
      return;
    }

    const signedAmount = direction === "withdraw" ? -amount : amount;

    enqueue({
      kind: "goal:add_contribution",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        goal_id: goalId,
        direction,
        amount,
        signedAmount,
        contributed_on: getTodayIsoDate(),
        note,
      },
    });

    setError(null);
    formRef.current?.reset();
    setResetKey((k) => k + 1);

    toast({
      message: `${direction === "deposit" ? "+" : "-"}${formatCurrency(amount, currency, locale)} dicatat`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="mt-4 space-y-3 border-t-2 border-[#121212]/15 pt-4"
    >
      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-1.5 text-xs font-bold text-[#121212]"
        >
          {error}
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
          className="neo-btn neo-btn-primary shrink-0 px-4 py-2 text-xs"
        >
          Catat
        </button>
      </div>
    </form>
  );
}
