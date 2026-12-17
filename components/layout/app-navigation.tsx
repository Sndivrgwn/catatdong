"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  LogOut,
  PieChart,
  Plus,
  ReceiptText,
  Repeat,
  Settings,
  Tags,
  Target,
  Wallet,
} from "lucide-react";
import { logout } from "@/lib/actions/auth";
import { openQuickAddModal } from "@/components/forms/quick-add-modal";

const SIDEBAR_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, fullPrefetch: false },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight, fullPrefetch: true },
  { href: "/accounts", label: "Akun & Dompet", icon: Wallet, fullPrefetch: false },
  { href: "/categories", label: "Kategori", icon: Tags, fullPrefetch: false },
  { href: "/budgets", label: "Anggaran", icon: PieChart, fullPrefetch: true },
  { href: "/goals", label: "Tujuan Tabungan", icon: Target, fullPrefetch: false },
  { href: "/bills", label: "Tagihan", icon: ReceiptText, fullPrefetch: true },
  { href: "/recurring", label: "Berulang", icon: Repeat, fullPrefetch: false },
  { href: "/reports", label: "Laporan", icon: BarChart3, fullPrefetch: true },
  { href: "/settings", label: "Pengaturan", icon: Settings, fullPrefetch: false },
] as const;

export function AppSidebar({
  workspaceName,
  displayName,
  email,
}: {
  workspaceName: string;
  displayName: string;
  email: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r-2 border-[#121212] bg-white p-4 md:flex">
      {/* Brand & Workspace Box */}
      <div className="mb-5 space-y-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#121212]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FFDE59] text-sm font-black shadow-[2px_2px_0px_0px_#121212]">
            C
          </span>
          CatatDong
        </Link>

        <div className="rounded-md border-2 border-[#121212] bg-[#FAF9F6] px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#525252]">
            Workspace
          </p>
          <p className="truncate text-sm font-bold text-[#121212]">
            {workspaceName}
          </p>
        </div>

        <button
          type="button"
          onClick={openQuickAddModal}
          className="neo-btn neo-btn-primary w-full py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Catat Transaksi
        </button>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 space-y-1.5">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.fullPrefetch ? true : undefined}
              className={`flex items-center gap-3 rounded-md border-2 px-3 py-2 text-sm font-bold transition-all ${
                active
                  ? "border-[#121212] bg-[#FFDE59] text-[#121212] shadow-[3px_3px_0px_0px_#121212]"
                  : "border-transparent text-[#121212] hover:border-[#121212] hover:bg-[#FAF9F6]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={2.5} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Profile Footer */}
      <div className="mt-5 border-t-2 border-[#121212] pt-4">
        <p className="truncate text-sm font-bold text-[#121212]">
          {displayName}
        </p>
        <p className="truncate text-xs font-medium text-[#525252]">{email}</p>
        <form action={logout} className="mt-3">
          <button
            type="submit"
            className="neo-btn neo-btn-secondary w-full py-1.5 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={2.5} />
            Keluar
          </button>
        </form>
      </div>
    </aside>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#121212] bg-white px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end text-center">
        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 rounded-md py-1 text-[10px] font-bold ${
            isActive("/dashboard")
              ? "text-[#121212]"
              : "text-[#525252]"
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-md border-2 ${
              isActive("/dashboard")
                ? "border-[#121212] bg-[#FFDE59]"
                : "border-transparent"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" strokeWidth={2.5} />
          </span>
          Home
        </Link>

        <Link
          href="/transactions"
          prefetch={true}
          className={`flex flex-col items-center gap-0.5 rounded-md py-1 text-[10px] font-bold ${
            isActive("/transactions")
              ? "text-[#121212]"
              : "text-[#525252]"
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-md border-2 ${
              isActive("/transactions")
                ? "border-[#121212] bg-[#FFDE59]"
                : "border-transparent"
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" strokeWidth={2.5} />
          </span>
          Transaksi
        </Link>

        {/* Center Raised Primary Action Button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={openQuickAddModal}
            aria-label="Catat transaksi baru"
            className="-mt-6 flex h-14 w-14 items-center justify-center rounded-lg border-2 border-[#121212] bg-[#FFDE59] text-[#121212] shadow-[4px_4px_0px_0px_#121212] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <Plus className="h-7 w-7" strokeWidth={3} />
          </button>
        </div>

        <Link
          href="/budgets"
          prefetch={true}
          className={`flex flex-col items-center gap-0.5 rounded-md py-1 text-[10px] font-bold ${
            isActive("/budgets")
              ? "text-[#121212]"
              : "text-[#525252]"
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-md border-2 ${
              isActive("/budgets")
                ? "border-[#121212] bg-[#FFDE59]"
                : "border-transparent"
            }`}
          >
            <PieChart className="h-4 w-4" strokeWidth={2.5} />
          </span>
          Anggaran
        </Link>

        <Link
          href="/accounts"
          className={`flex flex-col items-center gap-0.5 rounded-md py-1 text-[10px] font-bold ${
            isActive("/accounts")
              ? "text-[#121212]"
              : "text-[#525252]"
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-md border-2 ${
              isActive("/accounts")
                ? "border-[#121212] bg-[#FFDE59]"
                : "border-transparent"
            }`}
          >
            <Wallet className="h-4 w-4" strokeWidth={2.5} />
          </span>
          Akun
        </Link>
      </div>
    </nav>
  );
}
