import Link from "next/link";
import { Suspense } from "react";
import {
  BarChart3,
  ReceiptText,
  Repeat,
  Settings,
  Tags,
  Target,
} from "lucide-react";
import { QuickAddModal } from "@/components/forms/quick-add-modal";
import {
  AppSidebar,
  MobileBottomNav,
} from "@/components/layout/app-navigation";
import { ToastProvider } from "@/components/ui/toast-provider";
import { OptimisticProvider } from "@/components/providers/optimistic-provider";
import { getAppShellData } from "@/lib/queries/session";

async function AppShell({ children }: { children: React.ReactNode }) {
  const { displayName, email, locale, activeWorkspace, accounts, categories } =
    await getAppShellData();

  return (
    <OptimisticProvider workspaceId={activeWorkspace?.id ?? null}>
      <div className="flex min-h-screen bg-[#FAF9F6] text-[#121212]">
      <AppSidebar
        workspaceName={activeWorkspace?.name ?? "Workspace"}
        displayName={displayName}
        email={email}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimalist Mobile Top Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#121212] bg-white px-4 py-2.5 md:hidden">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FFDE59] text-xs font-black shadow-[2px_2px_0px_0px_#121212]">
              C
            </span>
            <div className="min-w-0 leading-tight">
              <span className="block">CatatDong</span>
              {activeWorkspace ? (
                <span className="block max-w-28 truncate text-[11px] font-bold text-[#525252]">
                  {activeWorkspace.name}
                </span>
              ) : null}
            </div>
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/bills"
              prefetch={true}
              aria-label="Tagihan"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <ReceiptText className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/reports"
              prefetch={true}
              aria-label="Laporan"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <BarChart3 className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/recurring"
              aria-label="Transaksi Berulang"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <Repeat className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/goals"
              aria-label="Tujuan Tabungan"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <Target className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/categories"
              aria-label="Kategori"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <Tags className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              href="/settings"
              aria-label="Pengaturan"
              className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#121212] bg-[#FAF9F6] active:bg-[#FFDE59]"
            >
              <Settings className="h-4 w-4" strokeWidth={2.5} />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 p-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:p-8 md:pb-8">
          {children}
        </main>
      </div>

      <MobileBottomNav />

      <QuickAddModal
        workspaceId={activeWorkspace?.id ?? null}
        accounts={accounts}
        categories={categories}
        locale={locale}
      />
      </div>
    </OptimisticProvider>
  );
}

export default function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-sm font-bold text-[#121212]">
            Memuat ruang kerja...
          </div>
        }
      >
        <AppShell>{children}</AppShell>
      </Suspense>
    </ToastProvider>
  );
}
