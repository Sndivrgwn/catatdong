"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";

type AccountOption = {
  id: string;
  name: string;
};

type ImportSummary = {
  imported: number;
  skippedDuplicates: number;
  skippedInvalid: number;
};

export function CsvImportExport({
  workspaceId,
  accounts,
  activeType,
}: {
  workspaceId: string;
  accounts: AccountOption[];
  activeType: string;
}) {
  const router = useRouter();
  const [showImport, setShowImport] = useState(false);
  const [defaultAccountId, setDefaultAccountId] = useState(
    accounts[0]?.id ?? ""
  );
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const exportUrl =
    activeType && activeType !== "all"
      ? `/api/export?workspace_id=${encodeURIComponent(workspaceId)}&type=${encodeURIComponent(activeType)}`
      : `/api/export?workspace_id=${encodeURIComponent(workspaceId)}`;

  function handleDownloadTemplate() {
    const sample =
      "\uFEFFdate,type,amount,account,category,payee,note\r\n" +
      "2026-12-01,expense,45000,Dompet Tunai,Makanan & Minuman,Warteg Bahari,Makan siang\r\n" +
      "2026-12-01,income,5000000,Dompet Tunai,Gaji,Perusahaan,Gaji bulanan\r\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-catatdong.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !defaultAccountId) return;

    setBusy(true);
    setError(null);
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspace_id", workspaceId);
      formData.append("default_account_id", defaultAccountId);

      const res = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        imported?: number;
        skippedDuplicates?: number;
        skippedInvalid?: number;
      };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Gagal mengimpor file CSV.");
        setBusy(false);
        return;
      }

      setSummary({
        imported: data.imported ?? 0,
        skippedDuplicates: data.skippedDuplicates ?? 0,
        skippedInvalid: data.skippedInvalid ?? 0,
      });
      setFile(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat mengunggah CSV.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <a
          href={exportUrl}
          className="neo-btn neo-btn-secondary flex-1 px-3.5 py-2 text-xs sm:flex-none"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
          Export CSV
        </a>

        <button
          type="button"
          onClick={() => setShowImport((v) => !v)}
          className={`neo-btn flex-1 px-3.5 py-2 text-xs sm:flex-none ${
            showImport ? "neo-btn-primary" : "neo-btn-secondary"
          }`}
        >
          <Upload className="h-3.5 w-3.5" strokeWidth={2.5} />
          Import CSV
        </button>
      </div>

      {showImport ? (
        <form onSubmit={handleImport} className="neo-card space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Import Transaksi CSV</h2>
              <p className="text-xs font-medium text-[#525252]">
                Maksimal 2 MB dan 2.000 baris. Duplikat otomatis dilewati.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold underline"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={2.5} />
              Unduh Template CSV
            </button>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#121212]"
            >
              {error}
            </div>
          ) : null}

          {summary ? (
            <div
              role="status"
              className="rounded-md border-2 border-[#121212] bg-[#4ADE80] px-3 py-2 text-xs font-bold text-[#121212]"
            >
              Import selesai: <strong>{summary.imported}</strong> baris masuk ·{" "}
              <strong>{summary.skippedDuplicates}</strong> duplikat dilewati ·{" "}
              <strong>{summary.skippedInvalid}</strong> baris tidak valid.
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="csv_default_account"
                className="block text-xs font-bold text-[#121212]"
              >
                Akun default (jika kolom akun kosong/tidak cocok)
              </label>
              <select
                id="csv_default_account"
                value={defaultAccountId}
                onChange={(e) => setDefaultAccountId(e.target.value)}
                required
                className="neo-input text-sm"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="csv_file"
                className="block text-xs font-bold text-[#121212]"
              >
                Pilih file (.csv)
              </label>
              <input
                id="csv_file"
                type="file"
                accept=".csv,text/csv"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="neo-input text-xs file:mr-3 file:rounded file:border-2 file:border-[#121212] file:bg-[#FFDE59] file:px-2.5 file:py-1 file:text-xs file:font-bold"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || !file || accounts.length === 0}
            className="neo-btn neo-btn-primary w-full px-5 py-2.5 text-sm sm:w-auto"
          >
            {busy ? "Mengimpor..." : "Mulai Import CSV"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
