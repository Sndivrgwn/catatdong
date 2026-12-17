"use client";

import { useRef, useState } from "react";
import { useOptimisticStore } from "@/components/providers/optimistic-provider";
import { useToast } from "@/components/ui/toast-provider";
import { generateClientUuid } from "@/lib/optimistic/storage";

export function CategoryForm({ workspaceId }: { workspaceId: string }) {
  const { enqueue } = useOptimisticStore();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const name = String(formData.get("name") ?? "").trim();
    if (!name) {
      setError("Nama kategori wajib diisi.");
      return;
    }

    const type =
      formData.get("type") === "income" ? ("income" as const) : ("expense" as const);
    const color = String(formData.get("color") ?? "").trim() || "#FFDE59";

    enqueue({
      kind: "category:create",
      data: {
        id: generateClientUuid(),
        workspace_id: workspaceId,
        name,
        type,
        color,
        is_archived: false,
      },
    });

    setError(null);
    formRef.current?.reset();
    toast({
      message: `Kategori "${name}" ditambahkan`,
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
      <h2 className="text-base font-extrabold">Tambah Kategori Kustom</h2>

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
        className="neo-btn neo-btn-primary px-5 py-2.5 text-sm"
      >
        Simpan Kategori
      </button>
    </form>
  );
}
