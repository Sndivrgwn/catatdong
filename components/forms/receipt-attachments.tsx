"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { deleteAttachment } from "@/lib/actions/attachments";

export type ReceiptAttachmentItem = {
  id: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  signedUrl: string | null;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ReceiptAttachments({
  workspaceId,
  transactionId,
  attachments,
}: {
  workspaceId: string;
  transactionId: string;
  attachments: ReceiptAttachmentItem[];
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setBusy(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspace_id", workspaceId);
      formData.append("transaction_id", transactionId);

      const res = await fetch("/api/attachments", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Gagal mengunggah lampiran struk.");
        setBusy(false);
        return;
      }

      setFile(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat mengunggah file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="neo-card space-y-5 p-6">
      <div>
        <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
          <Paperclip className="h-5 w-5" strokeWidth={2.5} />
          Lampiran Struk ({attachments.length})
        </h2>
        <p className="mt-0.5 text-xs font-medium text-[#525252]">
          Disimpan di bucket privat. Format JPG, PNG, WebP, atau PDF maksimal 5
          MB (divalidasi magic bytes di server).
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#121212]"
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleUpload}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="neo-input flex-1 text-xs file:mr-3 file:rounded file:border-2 file:border-[#121212] file:bg-[#FFDE59] file:px-2.5 file:py-1 file:text-xs file:font-bold"
        />
        <button
          type="submit"
          disabled={busy || !file}
          className="neo-btn neo-btn-primary shrink-0 px-4 py-2.5 text-xs"
        >
          <Upload className="h-4 w-4" strokeWidth={2.5} />
          {busy ? "Mengunggah..." : "Unggah Struk"}
        </button>
      </form>

      {attachments.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-[#121212] bg-[#FAF9F6] p-6 text-center text-xs font-bold text-[#525252]">
          Belum ada lampiran struk untuk transaksi ini.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {attachments.map((att) => {
            const isImage = att.mime_type.startsWith("image/");
            return (
              <div
                key={att.id}
                className="overflow-hidden rounded-lg border-2 border-[#121212] bg-[#FAF9F6]"
              >
                {isImage && att.signedUrl ? (
                  <a
                    href={att.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block border-b-2 border-[#121212] bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.signedUrl}
                      alt="Lampiran struk"
                      className="h-48 w-full object-cover"
                    />
                  </a>
                ) : (
                  <div className="flex h-32 flex-col items-center justify-center gap-2 border-b-2 border-[#121212] bg-white p-4">
                    <FileText className="h-8 w-8" strokeWidth={2.5} />
                    <span className="text-xs font-extrabold uppercase">
                      Dokumen PDF
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-[#121212]">
                      {att.mime_type === "application/pdf" ? "PDF" : "Gambar"} ·{" "}
                      <span className="font-money">
                        {formatFileSize(att.size_bytes)}
                      </span>
                    </p>
                    <p className="text-[11px] font-medium text-[#525252]">
                      Tautan privat berlaku 60 detik
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {att.signedUrl ? (
                      <a
                        href={att.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Buka lampiran"
                        className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59]"
                      >
                        <ExternalLink className="h-4 w-4" strokeWidth={2.5} />
                      </a>
                    ) : null}

                    <form action={deleteAttachment}>
                      <input type="hidden" name="id" value={att.id} />
                      <input
                        type="hidden"
                        name="transaction_id"
                        value={transactionId}
                      />
                      <button
                        type="submit"
                        aria-label="Hapus lampiran"
                        className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FF6B6B]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
