"use client";

import { useActionState, useEffect, useRef } from "react";
import { createCategory } from "@/lib/actions/categories";
import type { ActionState } from "@/lib/actions/accounts";

const initialState: ActionState = {};

export function CategoryForm({ workspaceId }: { workspaceId: string }) {
  const [state, formAction, isPending] = useActionState(
    createCategory,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="neo-card space-y-4 p-5">
      <h2 className="text-base font-extrabold">Tambah Kategori Kustom</h2>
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
            htmlFor="category_name"
            className="block text-sm font-bold text-[#121212]"
          >
            Nama kategori
          </label>
          <input
            id="category_name"
            name="name"
            type="text"
            required
            maxLength={60}
            placeholder="Mis. Kopi, Freelance"
            className="neo-input text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="category_type"
            className="block text-sm font-bold text-[#121212]"
          >
            Tipe
          </label>
          <select
            id="category_type"
            name="type"
            defaultValue="expense"
            className="neo-input text-sm"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="category_color"
            className="block text-sm font-bold text-[#121212]"
          >
            Warna label
          </label>
          <input
            id="category_color"
            name="color"
            type="color"
            defaultValue="#FFDE59"
            className="h-10 w-full cursor-pointer rounded-md border-2 border-[#121212] bg-white p-1"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        {isPending ? "Menyimpan..." : "Simpan Kategori"}
      </button>
    </form>
  );
}
