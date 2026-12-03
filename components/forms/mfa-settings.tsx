"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { NeoBadge } from "@/components/ui/neo";
import { createClient } from "@/lib/supabase/client";

type VerifiedFactor = {
  id: string;
  friendly_name?: string;
};

type EnrollData = {
  factorId: string;
  qrCode: string;
  secret: string;
};

export function MfaSettings() {
  const [factors, setFactors] = useState<VerifiedFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrollData, setEnrollData] = useState<EnrollData | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      setError("Gagal memuat status MFA.");
    } else {
      setFactors(
        (data?.totp ?? [])
          .filter((f) => f.status === "verified")
          .map((f) => ({ id: f.id, friendly_name: f.friendly_name }))
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  async function handleStartEnroll() {
    setBusy(true);
    setError(null);
    setSuccess(null);

    const supabase = createClient();
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Authenticator App",
    });

    if (enrollError || !data) {
      setError("Gagal memulai pendaftaran MFA. Coba lagi.");
      setBusy(false);
      return;
    }

    setEnrollData({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    });
    setBusy(false);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollData) return;

    setBusy(true);
    setError(null);

    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollData.factorId,
      code: code.trim(),
    });

    if (verifyError) {
      setError("Kode OTP tidak valid. Pastikan waktu perangkat sinkron.");
      setBusy(false);
      return;
    }

    setEnrollData(null);
    setCode("");
    setSuccess("Autentikasi dua faktor (TOTP) berhasil diaktifkan.");
    await loadFactors();
    setBusy(false);
  }

  async function handleUnenroll(factorId: string) {
    setBusy(true);
    setError(null);
    setSuccess(null);

    const supabase = createClient();
    const { error: unenrollError } = await supabase.auth.mfa.unenroll({
      factorId,
    });

    if (unenrollError) {
      setError("Gagal menonaktifkan MFA. Silakan coba lagi.");
    } else {
      setSuccess("MFA berhasil dinonaktifkan.");
      await loadFactors();
    }
    setBusy(false);
  }

  return (
    <section className="neo-card space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold">
            Autentikasi Dua Faktor (MFA / TOTP)
          </h2>
          <p className="text-xs font-medium text-[#525252]">
            Lindungi akun dengan aplikasi authenticator (Google Authenticator,
            1Password, Authy).
          </p>
        </div>
        {factors.length > 0 ? (
          <NeoBadge variant="income">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.5} />
            Aktif
          </NeoBadge>
        ) : (
          <NeoBadge variant="neutral">
            <ShieldOff className="h-3.5 w-3.5" strokeWidth={2.5} />
            Nonaktif
          </NeoBadge>
        )}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border-2 border-[#121212] bg-[#FF6B6B] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div
          role="status"
          className="rounded-md border-2 border-[#121212] bg-[#4ADE80] px-3 py-2 text-sm font-bold text-[#121212]"
        >
          {success}
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm font-bold text-[#525252]">
          Memeriksa status MFA...
        </p>
      ) : factors.length > 0 ? (
        <div className="space-y-2">
          {factors.map((factor) => (
            <div
              key={factor.id}
              className="flex items-center justify-between rounded-md border-2 border-[#121212] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-bold"
            >
              <span>{factor.friendly_name || "Authenticator App"}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUnenroll(factor.id)}
                className="neo-btn neo-btn-danger px-3 py-1 text-xs"
              >
                Nonaktifkan
              </button>
            </div>
          ))}
        </div>
      ) : enrollData ? (
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enrollData.qrCode}
              alt="QR Code Authenticator"
              className="h-40 w-40 rounded-md border-2 border-[#121212] bg-white p-2"
            />
            <div className="space-y-2 text-xs font-medium text-[#525252]">
              <p>
                1. Pindai QR code di samping menggunakan aplikasi authenticator
                kamu.
              </p>
              <p>
                2. Atau masukkan kode manual:{" "}
                <code className="rounded border border-[#121212] bg-[#FAF9F6] px-1.5 py-0.5 font-mono font-bold text-[#121212]">
                  {enrollData.secret}
                </code>
              </p>
              <p>3. Masukkan 6 digit kode verifikasi di bawah ini.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="neo-input font-money w-36 text-center text-sm tracking-widest"
            />
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="neo-btn neo-btn-primary px-4 py-2 text-sm"
            >
              {busy ? "Memverifikasi..." : "Verifikasi & Aktifkan"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEnrollData(null);
                setCode("");
              }}
              className="neo-btn neo-btn-secondary px-3 py-2 text-sm"
            >
              Batal
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={handleStartEnroll}
          className="neo-btn neo-btn-secondary px-4 py-2 text-sm"
        >
          {busy ? "Menyiapkan..." : "Aktifkan MFA (TOTP)"}
        </button>
      )}
    </section>
  );
}
