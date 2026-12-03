"use client";

import { Plus } from "lucide-react";
import { openQuickAddModal } from "@/components/forms/quick-add-modal";

export function QuickAddButton({
  label = "Catat Transaksi",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openQuickAddModal}
      className={`neo-btn neo-btn-primary px-4 py-2.5 text-sm ${className}`}
    >
      <Plus className="h-4 w-4" strokeWidth={2.5} />
      {label}
    </button>
  );
}
