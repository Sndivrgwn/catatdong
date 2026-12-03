/**
 * Skrip Pengujian Keamanan RLS Otomatis (Poin 9.1 — Siap CI/CD)
 *
 * Prasyarat env (di .env.local atau environment CI):
 * - NEXT_PUBLIC_SUPABASE_URL
 * - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * - SUPABASE_SERVICE_ROLE_KEY
 *
 * Jalankan: npm run test:rls
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error(
    "Missing env: pastikan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, dan SUPABASE_SERVICE_ROLE_KEY tersedia."
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function assert(condition, message) {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`PASS: ${message}`);
}

async function run() {
  const suffix = Date.now();
  const emailA = `rls-a-${suffix}@example.test`;
  const emailB = `rls-b-${suffix}@example.test`;
  const password = `TestPass!${suffix}`;

  let userAId = null;
  let userBId = null;

  try {
    const { data: createdA, error: errA } = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS User A" },
    });
    if (errA || !createdA.user) throw errA ?? new Error("Gagal membuat User A");
    userAId = createdA.user.id;

    const { data: createdB, error: errB } = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS User B" },
    });
    if (errB || !createdB.user) throw errB ?? new Error("Gagal membuat User B");
    userBId = createdB.user.id;

    const clientA = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const clientB = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const clientAnon = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const loginA = await clientA.auth.signInWithPassword({
      email: emailA,
      password,
    });
    if (loginA.error) throw loginA.error;

    const loginB = await clientB.auth.signInWithPassword({
      email: emailB,
      password,
    });
    if (loginB.error) throw loginB.error;

    const { data: wsA } = await clientA.from("workspaces").select("id").single();
    const { data: wsB } = await clientB.from("workspaces").select("id").single();
    const { data: accA } = await clientA.from("accounts").select("id").limit(1).single();
    if (!wsA || !wsB || !accA) {
      throw new Error("Workspace/akun default tidak ditemukan dari handle_new_user()");
    }

    const { data: txA, error: txErr } = await clientA
      .from("transactions")
      .insert({
        workspace_id: wsA.id,
        created_by: userAId,
        type: "expense",
        account_id: accA.id,
        amount: 125000,
        payee: "Rahasia User A",
      })
      .select("id")
      .single();
    if (txErr || !txA) throw txErr ?? new Error("Gagal membuat transaksi uji User A");

    // TEST 1: User B membaca transaksi User A -> 0 baris
    const readCross = await clientB
      .from("transactions")
      .select("id")
      .eq("workspace_id", wsA.id);
    assert(
      !readCross.error && (readCross.data?.length ?? 0) === 0,
      "Test 1: User B tidak bisa membaca transaksi workspace User A (0 baris)"
    );

    // TEST 2: User B injeksi account_id milik User A di workspace User B -> ditolak trigger
    const injectAcc = await clientB.from("transactions").insert({
      workspace_id: wsB.id,
      created_by: userBId,
      type: "expense",
      account_id: accA.id,
      amount: 50000,
    });
    assert(
      Boolean(injectAcc.error),
      "Test 2: Injeksi account_id lintas workspace ditolak oleh trigger database"
    );

    // TEST 3: User B sebagai viewer di workspace User A -> bisa baca, ditolak ubah/hapus
    await admin.from("workspace_members").insert({
      workspace_id: wsA.id,
      user_id: userBId,
      role: "viewer",
    });

    const viewerRead = await clientB
      .from("transactions")
      .select("id")
      .eq("id", txA.id);
    assert(
      viewerRead.data?.length === 1,
      "Test 3a: User B sebagai viewer dapat membaca transaksi workspace User A"
    );

    const viewerUpdate = await clientB
      .from("transactions")
      .update({ amount: 1 })
      .eq("id", txA.id)
      .select("id");
    assert(
      (viewerUpdate.data?.length ?? 0) === 0,
      "Test 3b: User B sebagai viewer diblokir saat mencoba UPDATE transaksi"
    );

    const viewerInsert = await clientB.from("transactions").insert({
      workspace_id: wsA.id,
      created_by: userBId,
      type: "expense",
      account_id: accA.id,
      amount: 10000,
    });
    assert(
      Boolean(viewerInsert.error),
      "Test 3c: User B sebagai viewer diblokir saat mencoba INSERT transaksi"
    );

    // TEST 4: Anon tanpa login -> ditolak
    const anonRead = await clientAnon.from("transactions").select("id").limit(1);
    assert(
      Boolean(anonRead.error),
      "Test 4: Request anon tanpa login ditolak oleh Postgres/RLS"
    );

    console.log("\n=== SEMUA PENGUJIAN KEAMANAN RLS LULUS 100% ===");
  } finally {
    if (userAId) await admin.auth.admin.deleteUser(userAId);
    if (userBId) await admin.auth.admin.deleteUser(userBId);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
