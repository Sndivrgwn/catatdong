import { NextResponse } from "next/server";
import { z } from "zod";
import { parseCsv } from "@/lib/csv";
import { sanitizeMoneyInput } from "@/lib/money";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB (Poin 8.2)
const MAX_ROWS = 2_000; // Maks 2.000 baris per unggahan (Poin 8.2)
const CHUNK_SIZE = 200;

const uuidSchema = z.string().uuid();

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const name of candidates) {
    const idx = headers.indexOf(name);
    if (idx !== -1) return idx;
  }
  return -1;
}

function normalizeDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  // Dukung DD/MM/YYYY atau DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }
  return null;
}

function normalizeType(raw: string): "income" | "expense" | null {
  const val = raw.trim().toLowerCase();
  if (["income", "pemasukan", "masuk", "credit", "in"].includes(val)) {
    return "income";
  }
  if (["expense", "pengeluaran", "keluar", "debit", "out"].includes(val)) {
    return "expense";
  }
  return null;
}

function makeFingerprint(
  date: string,
  type: string,
  amount: number,
  accountId: string,
  payee: string | null
): string {
  return `${date}|${type}|${amount.toFixed(2)}|${accountId}|${(payee ?? "").trim().toLowerCase()}`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sesi tidak valid. Silakan login kembali." },
      { status: 401 }
    );
  }

  const { success } = await ratelimitMutation.limit(`import:${user.id}`);
  if (!success) {
    return NextResponse.json(
      { ok: false, error: "Terlalu banyak permintaan import. Coba sesaat lagi." },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const workspaceId = String(formData.get("workspace_id") ?? "").trim();
  const defaultAccountId = String(
    formData.get("default_account_id") ?? ""
  ).trim();

  if (
    !uuidSchema.safeParse(workspaceId).success ||
    !uuidSchema.safeParse(defaultAccountId).success
  ) {
    return NextResponse.json(
      { ok: false, error: "Workspace atau akun default tidak valid." },
      { status: 400 }
    );
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Pilih file CSV terlebih dahulu." },
      { status: 400 }
    );
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    return NextResponse.json(
      { ok: false, error: "Hanya file berekstensi .csv yang didukung." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: "Ukuran file CSV harus antara 1 byte hingga maksimal 2 MB.",
      },
      { status: 400 }
    );
  }

  const rawText = await file.text();
  const { headers, rows } = parseCsv(rawText);

  if (headers.length === 0 || rows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "File CSV kosong atau tidak memiliki baris data." },
      { status: 400 }
    );
  }

  if (rows.length > MAX_ROWS) {
    return NextResponse.json(
      {
        ok: false,
        error: `Jumlah baris (${rows.length}) melebihi batas maksimal ${MAX_ROWS} baris per unggahan.`,
      },
      { status: 400 }
    );
  }

  const idxDate = findColumnIndex(headers, [
    "date",
    "tanggal",
    "transaction_date",
    "tgl",
  ]);
  const idxType = findColumnIndex(headers, ["type", "tipe", "jenis"]);
  const idxAmount = findColumnIndex(headers, [
    "amount",
    "nominal",
    "jumlah",
    "nilai",
  ]);
  const idxAccount = findColumnIndex(headers, ["account", "akun", "dompet"]);
  const idxCategory = findColumnIndex(headers, ["category", "kategori"]);
  const idxPayee = findColumnIndex(headers, [
    "payee",
    "penerima",
    "merchant",
    "toko",
  ]);
  const idxNote = findColumnIndex(headers, [
    "note",
    "catatan",
    "deskripsi",
    "keterangan",
  ]);

  if (idxDate === -1 || idxType === -1 || idxAmount === -1) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Header CSV wajib memiliki kolom: date/tanggal, type/tipe, dan amount/nominal.",
      },
      { status: 400 }
    );
  }

  const [{ data: accounts }, { data: categories }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name")
      .eq("workspace_id", workspaceId),
    supabase
      .from("categories")
      .select("id, name, type")
      .eq("workspace_id", workspaceId),
  ]);

  const accountByName = new Map(
    (accounts ?? []).map((a) => [a.name.trim().toLowerCase(), a.id])
  );
  const categoryByKey = new Map(
    (categories ?? []).map((c) => [
      `${c.type}:${c.name.trim().toLowerCase()}`,
      c.id,
    ])
  );

  type CandidateRow = {
    workspace_id: string;
    created_by: string;
    type: "income" | "expense";
    account_id: string;
    category_id: string | null;
    amount: number;
    transaction_date: string;
    payee: string | null;
    note: string | null;
    fingerprint: string;
  };

  const candidates: CandidateRow[] = [];
  let skippedInvalid = 0;

  for (const row of rows) {
    const txDate = normalizeDate(row[idxDate] ?? "");
    const txType = normalizeType(row[idxType] ?? "");
    const cleanedAmount = sanitizeMoneyInput(row[idxAmount] ?? "", true);
    const amount = Number(cleanedAmount);

    if (
      !txDate ||
      !txType ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1_000_000_000_000
    ) {
      skippedInvalid += 1;
      continue;
    }

    const roundedAmount = Math.round(amount * 100) / 100;
    const rawAccName =
      idxAccount !== -1 ? (row[idxAccount] ?? "").trim().toLowerCase() : "";
    const accountId = accountByName.get(rawAccName) ?? defaultAccountId;

    const rawCatName =
      idxCategory !== -1 ? (row[idxCategory] ?? "").trim().toLowerCase() : "";
    const categoryId = rawCatName
      ? (categoryByKey.get(`${txType}:${rawCatName}`) ?? null)
      : null;

    const payee =
      idxPayee !== -1 ? (row[idxPayee] ?? "").trim().slice(0, 100) || null : null;
    const note =
      idxNote !== -1 ? (row[idxNote] ?? "").trim().slice(0, 500) || null : null;

    candidates.push({
      workspace_id: workspaceId,
      created_by: user.id,
      type: txType,
      account_id: accountId,
      category_id: categoryId,
      amount: roundedAmount,
      transaction_date: txDate,
      payee,
      note,
      fingerprint: makeFingerprint(
        txDate,
        txType,
        roundedAmount,
        accountId,
        payee
      ),
    });
  }

  if (candidates.length === 0) {
    return NextResponse.json({
      ok: true,
      imported: 0,
      skippedDuplicates: 0,
      skippedInvalid,
    });
  }

  // Deteksi duplikat terhadap transaksi yang sudah ada dalam rentang tanggal CSV
  const dates = candidates.map((c) => c.transaction_date).sort();
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];

  const { data: existing } = await supabase
    .from("transactions")
    .select("transaction_date, type, amount, account_id, payee")
    .eq("workspace_id", workspaceId)
    .gte("transaction_date", minDate)
    .lte("transaction_date", maxDate);

  const seen = new Set(
    (existing ?? []).map((tx) =>
      makeFingerprint(
        tx.transaction_date,
        tx.type,
        Number(tx.amount),
        tx.account_id,
        tx.payee
      )
    )
  );

  const toInsert: Array<Omit<CandidateRow, "fingerprint">> = [];
  let skippedDuplicates = 0;

  for (const item of candidates) {
    if (seen.has(item.fingerprint)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(item.fingerprint);
    const { fingerprint: _fp, ...dbRow } = item;
    void _fp;
    toInsert.push(dbRow);
  }

  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + CHUNK_SIZE);
    const { error } = await supabase.from("transactions").insert(chunk);
    if (error) {
      console.error("[csvImport_error]", { code: error.code, userId: user.id });
      return NextResponse.json(
        {
          ok: false,
          error:
            "Terjadi kesalahan saat menyimpan sebagian baris CSV. Periksa data akun dan coba lagi.",
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    imported: toInsert.length,
    skippedDuplicates,
    skippedInvalid,
  });
}
