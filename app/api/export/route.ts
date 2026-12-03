import { NextResponse } from "next/server";
import { serializeCsv } from "@/lib/csv";
import { getTodayIsoDate } from "@/lib/money";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan login kembali." },
      { status: 401 }
    );
  }

  const { success } = await ratelimitMutation.limit(`export:${user.id}`);
  if (!success) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan export. Coba sesaat lagi." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const requestedWs = searchParams.get("workspace_id");
  const typeFilter = searchParams.get("type");

  const { data: workspaces } = await supabase
    .from("workspaces")
    .select("id")
    .order("is_personal", { ascending: false })
    .order("created_at", { ascending: true });

  const workspaceId =
    (requestedWs && workspaces?.some((w) => w.id === requestedWs)
      ? requestedWs
      : workspaces?.[0]?.id) ?? null;

  if (!workspaceId) {
    return NextResponse.json(
      { error: "Workspace tidak ditemukan." },
      { status: 404 }
    );
  }

  let txQuery = supabase
    .from("transactions")
    .select(
      "transaction_date, type, amount, payee, note, account_id, to_account_id, category_id"
    )
    .eq("workspace_id", workspaceId)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10_000);

  if (
    typeFilter === "income" ||
    typeFilter === "expense" ||
    typeFilter === "transfer"
  ) {
    txQuery = txQuery.eq("type", typeFilter);
  }

  const [{ data: accounts }, { data: categories }, { data: transactions }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, currency")
        .eq("workspace_id", workspaceId),
      supabase
        .from("categories")
        .select("id, name")
        .eq("workspace_id", workspaceId),
      txQuery,
    ]);

  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  const headers = [
    "date",
    "type",
    "amount",
    "currency",
    "account",
    "to_account",
    "category",
    "payee",
    "note",
  ];

  const rows = (transactions ?? []).map((tx) => {
    const acc = accountMap.get(tx.account_id);
    const toAcc = tx.to_account_id ? accountMap.get(tx.to_account_id) : null;
    const catName = tx.category_id ? (categoryMap.get(tx.category_id) ?? "") : "";
    return [
      tx.transaction_date,
      tx.type,
      Number(tx.amount),
      acc?.currency ?? "IDR",
      acc?.name ?? "",
      toAcc?.name ?? "",
      catName,
      tx.payee ?? "",
      tx.note ?? "",
    ];
  });

  const csvBody = serializeCsv(headers, rows);
  const filename = `catatdong-transaksi-${getTodayIsoDate()}.csv`;

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
