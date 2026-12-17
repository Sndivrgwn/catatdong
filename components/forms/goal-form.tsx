"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/forms/currency-input";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { generateClientUuid } from "@/lib/optimistic/storage";

export function GoalForm({
  workspaceId,
  currency = "IDR",
  locale = "id-ID",
}: {
  workspaceId: string;
  currency?: string;
  locale?: string;
}) {
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const name = String(formData.get("name") ?? "").trim();
    const rawTarget = String(formData.get("target_amount") ?? "").trim();
    const targetAmount = Number(rawTarget);
    const rawDate = String(formData.get("target_date") ?? "").trim() || null;

    if (!name) {
      setError("Nama tujuan tabungan wajib diisi.");
      return;
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setError("Target nominal harus lebih dari 0.");
      return;
    }

    enqueue({
      kind: "goal:create",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        name,
        target_amount: targetAmount,
        target_date: rawDate,
        is_completed: false,
      },
    });

    setError(null);
    formRef.current?.reset();
    setResetKey((k) => k + 1);
    toast({
      message: `Tujuan "${name}" dibuat`,
      variant: "success",
      duration: 2400,
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="neo-card space-y-4 p-5"
    >
      <div>
        <h2 className="text-base font-extrabold">Buat Tujuan Tabungan Baru</h2>
        <p className="text-xs font-medium text-[#525252]">
          Pelacakan tabungan virtual (terpisah dari saldo riil akun).
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {error}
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
        className="neo-btn neo-btn-primary w-full px-5 py-2.5 text-sm sm:w-auto"
      >
        Buat Tujuan Tabungan
      </button>
    </form>
  );
}
