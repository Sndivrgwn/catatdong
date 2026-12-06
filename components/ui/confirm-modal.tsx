"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  variant = "danger",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="neo-card-lg w-full max-w-md bg-white p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] ${
                variant === "danger" ? "bg-[#FF6B6B]" : "bg-[#FFDE59]"
              }`}
            >
              <AlertTriangle className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <h2
              id="confirm-modal-title"
              className="text-lg font-extrabold tracking-tight text-[#121212]"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Tutup dialog"
            onClick={onCancel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FAF9F6]"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>

        <p className="mt-3 text-sm font-medium leading-relaxed text-[#525252]">
          {description}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="neo-btn neo-btn-secondary px-4 py-2 text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className={`neo-btn px-4 py-2 text-sm ${
              variant === "danger" ? "neo-btn-danger" : "neo-btn-primary"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
