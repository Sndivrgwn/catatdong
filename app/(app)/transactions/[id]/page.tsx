import Link from "next/link";
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EditTransactionForm } from "@/components/forms/edit-transaction-form";
import {
  ReceiptAttachments,
  type ReceiptAttachmentItem,
} from "@/components/forms/receipt-attachments";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { requireAuthContext } from "@/lib/queries/session";

async function EditTransactionLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditTransactionContent id={id} />;
}

async function EditTransactionContent({ id }: { id: string }) {
  "use cache: private";
  cacheLife({ stale: 300 });

  const { supabase, profile, activeWorkspace } = await requireAuthContext();

  if (!activeWorkspace) {
    notFound();
  }

  const [
    { data: transaction },
    { data: accounts },
    { data: categories },
    { data: rawAttachments },
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        "id, workspace_id, type, account_id, to_account_id, category_id, amount, transaction_date, payee, note"
      )
      .eq("id", id)
      .eq("workspace_id", activeWorkspace.id)
      .single(),
    supabase
      .from("accounts")
      .select("id, name, currency")
      .eq("workspace_id", activeWorkspace.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, type")
      .eq("workspace_id", activeWorkspace.id)
      .order("name", { ascending: true }),
    supabase
      .from("attachments")
      .select("id, storage_path, mime_type, size_bytes, created_at")
      .eq("transaction_id", id)
      .eq("workspace_id", activeWorkspace.id)
      .order("created_at", { ascending: false }),
  ]);

  if (!transaction) {
    notFound();
  }

  // Buat signed URL berdurasi 60 detik untuk setiap lampiran privat (Poin 6.1)
  const attachments: ReceiptAttachmentItem[] = await Promise.all(
    (rawAttachments ?? []).map(async (att) => {
      const { data: signed } = await supabase.storage
        .from("receipts")
        .createSignedUrl(att.storage_path, 60);
      return {
        id: att.id,
        mime_type: att.mime_type,
        size_bytes: att.size_bytes,
        created_at: att.created_at,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  return (
    <div className="space-y-6">
      <Link
        href="/transactions"
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#121212] underline"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
        Kembali ke Daftar Transaksi
      </Link>

      <EditTransactionForm
        transaction={{
          ...transaction,
          amount: Number(transaction.amount),
        }}
        accounts={accounts ?? []}
        categories={categories ?? []}
        locale={profile?.locale ?? "id-ID"}
      />

      <ReceiptAttachments
        workspaceId={activeWorkspace.id}
        transactionId={transaction.id}
        attachments={attachments}
      />
    </div>
  );
}

export default function TransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton cards={1} />}>
      <EditTransactionLoader params={params} />
    </Suspense>
  );
}
