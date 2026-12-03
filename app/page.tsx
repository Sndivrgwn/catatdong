import Link from "next/link";
import { ArrowRight, ShieldCheck, Wallet, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-12 text-[#121212]">
      <main className="w-full max-w-2xl space-y-8">
        <div className="neo-card-lg space-y-5 p-7 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#121212] bg-[#FFDE59] px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
            Keuangan Pribadi & Keluarga
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            CatatDong.
          </h1>
          <p className="max-w-lg text-base font-medium text-[#525252]">
            Catat transaksi dalam 3 ketukan, pantau saldo per dompet secara
            presisi, dan jaga anggaran bulanan tanpa ribet.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Link
              href="/register"
              className="neo-btn neo-btn-primary px-6 py-3 text-sm"
            >
              Buat Akun Gratis
              <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/login"
              className="neo-btn neo-btn-secondary px-6 py-3 text-sm"
            >
              Masuk ke Akun
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="neo-card p-4">
            <Zap className="h-5 w-5 text-[#121212]" strokeWidth={2.5} />
            <h2 className="mt-2 text-sm font-extrabold">Input 3 Ketukan</h2>
            <p className="mt-1 text-xs font-medium text-[#525252]">
              Catat pemasukan, pengeluaran, atau transfer di bawah 7 detik.
            </p>
          </div>
          <div className="neo-card p-4">
            <Wallet className="h-5 w-5 text-[#121212]" strokeWidth={2.5} />
            <h2 className="mt-2 text-sm font-extrabold">Akurasi Mutlak</h2>
            <p className="mt-1 text-xs font-medium text-[#525252]">
              Desimal presisi tinggi di database — tanpa galat pembulatan.
            </p>
          </div>
          <div className="neo-card p-4">
            <ShieldCheck className="h-5 w-5 text-[#121212]" strokeWidth={2.5} />
            <h2 className="mt-2 text-sm font-extrabold">Zero-Trust RLS</h2>
            <p className="mt-1 text-xs font-medium text-[#525252]">
              Isolasi data ketat per workspace dengan dukungan MFA TOTP.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
