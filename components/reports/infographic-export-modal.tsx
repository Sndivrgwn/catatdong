"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";
import {
  FORMAT_DIMENSIONS,
  THEME_PALETTES,
  renderInfographicToCanvas,
  type InfographicFormat,
  type InfographicStatsData,
  type InfographicTheme,
} from "@/lib/infographic-renderer";

export function InfographicExportButton({
  stats,
  label = "Infografis PNG",
}: {
  stats: InfographicStatsData;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="neo-btn neo-btn-primary w-full px-3 py-2 text-xs sm:w-auto"
      >
        <ImageIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
        {label}
      </button>

      {open ? (
        <InfographicExportModal stats={stats} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

function InfographicExportModal({
  stats,
  onClose,
}: {
  stats: InfographicStatsData;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [format, setFormat] = useState<InfographicFormat>("feed");
  const [theme, setTheme] = useState<InfographicTheme>("classic");
  const [hideAmounts, setHideAmounts] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      renderInfographicToCanvas(canvasRef.current, stats, {
        format,
        theme,
        hideAmounts,
      });
    };

    draw();
    // Re-draw once web fonts finish loading so Space Grotesk & JetBrains Mono render crisply
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [stats, format, theme, hideAmounts]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const slugPeriod = stats.periodLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const filename = `catatdong-infografis-${slugPeriod}-${format}.png`;

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({
        message: "Infografis PNG berhasil diunduh!",
        variant: "success",
      });
    }, "image/png");
  }

  async function handleCopyImage() {
    const canvas = canvasRef.current;
    if (!canvas || typeof ClipboardItem === "undefined") {
      toast({
        message: "Browser tidak mendukung salin gambar. Gunakan tombol Unduh PNG.",
        variant: "info",
      });
      return;
    }

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        setCopied(true);
        toast({
          message: "Gambar infografis disalin ke clipboard!",
          variant: "success",
        });
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast({
          message: "Gagal menyalin gambar. Gunakan tombol Unduh PNG.",
          variant: "error",
        });
      }
    }, "image/png");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Infografis PNG"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-[#121212] bg-[#FAF9F6] shadow-[6px_6px_0px_0px_#121212]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b-2 border-[#121212] bg-white px-5 py-3.5">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">
              Export Infografis PNG
            </h2>
            <p className="text-xs font-medium text-[#525252]">
              Pilih format & tema, lalu unduh sebagai gambar HD siap bagikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-white hover:bg-[#FFDE59]"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 lg:col-span-4">
            {/* Format Picker */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
                Format Layout
              </p>
              <div className="grid gap-2">
                {(
                  Object.entries(FORMAT_DIMENSIONS) as Array<
                    [
                      InfographicFormat,
                      (typeof FORMAT_DIMENSIONS)[InfographicFormat],
                    ]
                  >
                ).map(([key, meta]) => {
                  const active = format === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormat(key)}
                      className={`flex items-center justify-between rounded-md border-2 border-[#121212] px-3 py-2 text-left text-xs font-bold transition-all ${
                        active
                          ? "bg-[#FFDE59] shadow-[3px_3px_0px_0px_#121212]"
                          : "bg-white hover:bg-[#f4f2ec]"
                      }`}
                    >
                      <span>{meta.label}</span>
                      <span className="font-money text-[11px] text-[#525252]">
                        {meta.ratio}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Picker */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
                Tema Warna
              </p>
              <div className="grid gap-2">
                {(
                  Object.entries(THEME_PALETTES) as Array<
                    [
                      InfographicTheme,
                      (typeof THEME_PALETTES)[InfographicTheme],
                    ]
                  >
                ).map(([key, pal]) => {
                  const active = theme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTheme(key)}
                      className={`flex items-center gap-2.5 rounded-md border-2 border-[#121212] px-3 py-2 text-xs font-bold transition-all ${
                        active
                          ? "bg-white shadow-[3px_3px_0px_0px_#121212]"
                          : "bg-white/60 hover:bg-white"
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full border-2 border-[#121212]"
                        style={{ backgroundColor: pal.accent }}
                      />
                      <span>{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Privacy Mode Toggle */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525252]">
                Privasi
              </p>
              <button
                type="button"
                onClick={() => setHideAmounts((v) => !v)}
                className={`flex w-full items-center justify-between rounded-md border-2 border-[#121212] px-3 py-2.5 text-xs font-bold transition-all ${
                  hideAmounts
                    ? "bg-[#121212] text-white"
                    : "bg-white text-[#121212] hover:bg-[#f4f2ec]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {hideAmounts ? (
                    <EyeOff className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={2.5} />
                  )}
                  Sembunyikan Nominal
                </span>
                <span className="text-[11px] uppercase">
                  {hideAmounts ? "Aktif" : "Mati"}
                </span>
              </button>
              <p className="text-[11px] font-medium text-[#525252]">
                Cocok jika ingin membagikan rasio tabungan & tren tanpa
                menampilkan angka rupiah.
              </p>
            </div>

            {/* Export Actions */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
              >
                <Download className="h-4 w-4" strokeWidth={2.5} />
                Unduh PNG (HD)
              </button>
              <button
                type="button"
                onClick={handleCopyImage}
                className="neo-btn neo-btn-secondary w-full py-2 text-xs"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={2.5} />
                )}
                {copied ? "Tersalin!" : "Salin ke Clipboard"}
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#121212] bg-white p-4 lg:col-span-8">
            <canvas
              ref={canvasRef}
              className="max-h-[62dvh] w-auto max-w-full rounded-md border-2 border-[#121212] shadow-[4px_4px_0px_0px_#121212]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
