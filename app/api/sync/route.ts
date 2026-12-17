import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { OutboxMutation, SyncResultItem } from "@/lib/optimistic/types";
import { ratelimitMutation } from "@/lib/security/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { accountSchema } from "@/lib/validators/account";
import {
  billSchema,
  payBillSchema,
  payBulkBillsSchema,
} from "@/lib/validators/bill";
import { budgetSchema } from "@/lib/validators/budget";
import { categorySchema } from "@/lib/validators/category";
import { goalContributionSchema, goalSchema } from "@/lib/validators/goal";
import { recurringRuleSchema } from "@/lib/validators/recurring";
import { transactionSchema } from "@/lib/validators/transaction";

const uuidSchema = z.string().uuid();
const bulkIdsSchema = z.array(uuidSchema).min(1).max(100);

function advanceIsoDate(
  isoDate: string,
  frequency: "daily" | "weekly" | "monthly" | "yearly",
  intervalCount: number
): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (frequency === "daily") date.setDate(date.getDate() + intervalCount);
  if (frequency === "weekly") date.setDate(date.getDate() + intervalCount * 7);
  if (frequency === "monthly") date.setMonth(date.getMonth() + intervalCount);
  if (frequency === "yearly")
    date.setFullYear(date.getFullYear() + intervalCount);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export async function POST(request: Request) {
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

  const { success } = await ratelimitMutation.limit(`sync:${user.id}`);
  if (!success) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan sinkronisasi. Coba sesaat lagi." },
      { status: 429 }
    );
  }

  let body: { mutations?: OutboxMutation[] };
  try {
    const rawText = await request.text();
    body = JSON.parse(rawText) as { mutations?: OutboxMutation[] };
  } catch {
    return NextResponse.json(
      { error: "Payload sinkronisasi tidak valid." },
      { status: 400 }
    );
  }

  const mutations = Array.isArray(body?.mutations)
    ? body.mutations.slice(0, 50)
    : [];

  if (mutations.length === 0) {
    return NextResponse.json({ results: [] });
  }

  const results: SyncResultItem[] = [];
  const pathsToRevalidate = new Set<string>();

  for (const item of mutations) {
    const mutationId =
      typeof item?.mutationId === "string" ? item.mutationId : "unknown";
    const payload = item?.payload;

    if (!payload || typeof payload.kind !== "string") {
      results.push({
        mutationId,
        ok: false,
        fatal: true,
        error: "Format mutasi tidak dikenali.",
      });
      continue;
    }

    try {
      switch (payload.kind) {
        case "transaction:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = transactionSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error:
                parsed.success
                  ? "ID transaksi tidak valid."
                  : parsed.error.issues[0]?.message ??
                    "Data transaksi tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("transactions").insert({
            id: idCheck.data,
            ...parsed.data,
            created_by: user.id,
          });

          if (error) {
            if (error.code === "23505") {
              // Already synced via prior keepalive/sendBeacon call
              results.push({ mutationId, ok: true });
              break;
            }
            const isCrossCurrency = error.message?.includes("Cross-currency");
            results.push({
              mutationId,
              ok: false,
              fatal: Boolean(isCrossCurrency || error.code === "23503"),
              error: isCrossCurrency
                ? "Transfer antar mata uang berbeda belum didukung."
                : "Gagal menyimpan transaksi.",
            });
            break;
          }

          if (Array.isArray(payload.bills) && payload.bills.length > 0) {
            const billRows = [];
            for (const b of payload.bills.slice(0, 36)) {
              const billIdCheck = uuidSchema.safeParse(b.id);
              const parsedBill = billSchema.safeParse({
                workspace_id: parsed.data.workspace_id,
                account_id: b.account_id ?? parsed.data.account_id,
                transaction_id: idCheck.data,
                category_id: b.category_id ?? parsed.data.category_id ?? null,
                title: b.title,
                amount: b.amount,
                due_date: b.due_date,
                installment_number: b.installment_number,
                installment_total: b.installment_total,
                note: b.note ?? null,
              });
              if (billIdCheck.success && parsedBill.success) {
                billRows.push({
                  id: billIdCheck.data,
                  ...parsedBill.data,
                  created_by: user.id,
                  status: "unpaid" as const,
                });
              }
            }
            if (billRows.length > 0) {
              const { error: billsErr } = await supabase
                .from("bills")
                .upsert(billRows, { onConflict: "id", ignoreDuplicates: true });
              if (billsErr) {
                console.error("[sync_transaction_bills_error]", {
                  code: billsErr.code,
                  userId: user.id,
                });
              }
              pathsToRevalidate.add("/bills");
            }
          }

          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          results.push({ mutationId, ok: true });
          break;
        }

        case "transaction:update": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = transactionSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error:
                parsed.success
                  ? "ID transaksi tidak valid."
                  : parsed.error.issues[0]?.message ??
                    "Data transaksi tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("transactions")
            .update({
              type: parsed.data.type,
              account_id: parsed.data.account_id,
              to_account_id: parsed.data.to_account_id ?? null,
              category_id: parsed.data.category_id ?? null,
              amount: parsed.data.amount,
              transaction_date: parsed.data.transaction_date,
              payee: parsed.data.payee ?? null,
              note: parsed.data.note ?? null,
            })
            .eq("id", idCheck.data);

          if (error) {
            const isCrossCurrency = error.message?.includes("Cross-currency");
            results.push({
              mutationId,
              ok: false,
              fatal: Boolean(isCrossCurrency),
              error: isCrossCurrency
                ? "Transfer antar mata uang berbeda belum didukung."
                : "Gagal memperbarui transaksi.",
            });
            break;
          }

          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add(`/transactions/${idCheck.data}`);
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          results.push({ mutationId, ok: true });
          break;
        }

        case "transaction:delete": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID transaksi tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("transactions")
            .delete()
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus transaksi.",
            });
            break;
          }

          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          pathsToRevalidate.add("/bills");
          results.push({ mutationId, ok: true });
          break;
        }

        case "transaction:bulk_delete": {
          const idsCheck = bulkIdsSchema.safeParse(payload.ids);
          if (!idsCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "Daftar ID transaksi tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("transactions")
            .delete()
            .in("id", idsCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus transaksi terpilih.",
            });
            break;
          }

          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          pathsToRevalidate.add("/bills");
          results.push({ mutationId, ok: true });
          break;
        }

        case "account:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = accountSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID akun tidak valid."
                : parsed.error.issues[0]?.message ?? "Data akun tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("accounts").insert({
            id: idCheck.data,
            ...parsed.data,
          });

          if (error) {
            if (error.code === "23505") {
              const { data: existing } = await supabase
                .from("accounts")
                .select("id")
                .eq("id", idCheck.data)
                .maybeSingle();
              if (existing) {
                results.push({ mutationId, ok: true });
                break;
              }
              results.push({
                mutationId,
                ok: false,
                fatal: true,
                error: "Nama akun sudah digunakan di workspace ini.",
              });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menambahkan akun.",
            });
            break;
          }

          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/transactions");
          results.push({ mutationId, ok: true });
          break;
        }

        case "account:toggle_archive": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID akun tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("accounts")
            .update({ is_archived: Boolean(payload.is_archived) })
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal mengubah status arsip akun.",
            });
            break;
          }

          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/transactions");
          results.push({ mutationId, ok: true });
          break;
        }

        case "category:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = categorySchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID kategori tidak valid."
                : parsed.error.issues[0]?.message ??
                  "Data kategori tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("categories").insert({
            id: idCheck.data,
            ...parsed.data,
          });

          if (error) {
            if (error.code === "23505") {
              const { data: existing } = await supabase
                .from("categories")
                .select("id")
                .eq("id", idCheck.data)
                .maybeSingle();
              if (existing) {
                results.push({ mutationId, ok: true });
                break;
              }
              results.push({
                mutationId,
                ok: false,
                fatal: true,
                error: "Kategori dengan nama dan tipe tersebut sudah ada.",
              });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menambahkan kategori.",
            });
            break;
          }

          pathsToRevalidate.add("/categories");
          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/budgets");
          results.push({ mutationId, ok: true });
          break;
        }

        case "category:toggle_archive": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID kategori tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("categories")
            .update({ is_archived: Boolean(payload.is_archived) })
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal mengubah status arsip kategori.",
            });
            break;
          }

          pathsToRevalidate.add("/categories");
          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/budgets");
          results.push({ mutationId, ok: true });
          break;
        }

        case "budget:upsert": {
          const periodMonth = payload.data.period.slice(0, 7);
          const parsed = budgetSchema.safeParse({
            workspace_id: payload.data.workspace_id,
            category_id: payload.data.category_id,
            period: periodMonth,
            amount: payload.data.amount,
          });
          if (!parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error:
                parsed.error.issues[0]?.message ?? "Data anggaran tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("budgets").upsert(parsed.data, {
            onConflict: "workspace_id,category_id,period",
          });

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menyimpan anggaran.",
            });
            break;
          }

          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/dashboard");
          results.push({ mutationId, ok: true });
          break;
        }

        case "budget:delete": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID anggaran tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("budgets")
            .delete()
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus anggaran.",
            });
            break;
          }

          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/dashboard");
          results.push({ mutationId, ok: true });
          break;
        }

        case "goal:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = goalSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID tujuan tabungan tidak valid."
                : parsed.error.issues[0]?.message ??
                  "Data tujuan tabungan tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("goals").insert({
            id: idCheck.data,
            ...parsed.data,
          });

          if (error) {
            if (error.code === "23505") {
              results.push({ mutationId, ok: true });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menambahkan tujuan tabungan.",
            });
            break;
          }

          pathsToRevalidate.add("/goals");
          results.push({ mutationId, ok: true });
          break;
        }

        case "goal:toggle_completed": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID tujuan tabungan tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("goals")
            .update({ is_completed: Boolean(payload.is_completed) })
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal memperbarui status tujuan tabungan.",
            });
            break;
          }

          pathsToRevalidate.add("/goals");
          results.push({ mutationId, ok: true });
          break;
        }

        case "goal:delete": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID tujuan tabungan tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("goals")
            .delete()
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus tujuan tabungan.",
            });
            break;
          }

          pathsToRevalidate.add("/goals");
          results.push({ mutationId, ok: true });
          break;
        }

        case "goal:add_contribution": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = goalContributionSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID kontribusi tidak valid."
                : parsed.error.issues[0]?.message ??
                  "Data kontribusi tidak valid.",
            });
            break;
          }

          const signedAmount =
            parsed.data.direction === "withdraw"
              ? -parsed.data.amount
              : parsed.data.amount;

          const { error } = await supabase.from("goal_contributions").insert({
            id: idCheck.data,
            workspace_id: parsed.data.workspace_id,
            goal_id: parsed.data.goal_id,
            created_by: user.id,
            amount: signedAmount,
            contributed_on: parsed.data.contributed_on,
            note: parsed.data.note ?? null,
          });

          if (error) {
            if (error.code === "23505") {
              results.push({ mutationId, ok: true });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal mencatat kontribusi tabungan.",
            });
            break;
          }

          pathsToRevalidate.add("/goals");
          results.push({ mutationId, ok: true });
          break;
        }

        case "recurring:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = recurringRuleSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID jadwal tidak valid."
                : parsed.error.issues[0]?.message ??
                  "Data jadwal berulang tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("recurring_rules").insert({
            id: idCheck.data,
            ...parsed.data,
            created_by: user.id,
            next_run_date: parsed.data.start_date,
          });

          if (error) {
            if (error.code === "23505") {
              results.push({ mutationId, ok: true });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menyimpan jadwal transaksi berulang.",
            });
            break;
          }

          pathsToRevalidate.add("/recurring");
          results.push({ mutationId, ok: true });
          break;
        }

        case "recurring:toggle_active": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID jadwal tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("recurring_rules")
            .update({ is_active: Boolean(payload.is_active) })
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal memperbarui status jadwal.",
            });
            break;
          }

          pathsToRevalidate.add("/recurring");
          results.push({ mutationId, ok: true });
          break;
        }

        case "recurring:delete": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID jadwal tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("recurring_rules")
            .delete()
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus jadwal berulang.",
            });
            break;
          }

          pathsToRevalidate.add("/recurring");
          results.push({ mutationId, ok: true });
          break;
        }

        case "recurring:run_now": {
          const ruleIdCheck = uuidSchema.safeParse(payload.ruleId);
          const txIdCheck = uuidSchema.safeParse(payload.transactionId);
          if (!ruleIdCheck.success || !txIdCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID jadwal atau transaksi tidak valid.",
            });
            break;
          }

          const { data: rule } = await supabase
            .from("recurring_rules")
            .select(
              "id, workspace_id, account_id, category_id, type, amount, note, frequency, interval_count, next_run_date, end_date"
            )
            .eq("id", ruleIdCheck.data)
            .single();

          if (!rule) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "Jadwal tidak ditemukan.",
            });
            break;
          }

          const { error: insertError } = await supabase
            .from("transactions")
            .insert({
              id: txIdCheck.data,
              workspace_id: rule.workspace_id,
              created_by: user.id,
              type: rule.type,
              account_id: rule.account_id,
              category_id: rule.category_id,
              amount: Number(rule.amount),
              transaction_date: rule.next_run_date,
              note: rule.note,
              recurring_rule_id: rule.id,
            });

          if (insertError) {
            if (insertError.code === "23505") {
              // Already recorded by an earlier attempt
              results.push({ mutationId, ok: true });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal mencatat transaksi dari jadwal.",
            });
            break;
          }

          const nextDate = advanceIsoDate(
            rule.next_run_date,
            rule.frequency,
            rule.interval_count
          );
          const shouldDeactivate = Boolean(
            rule.end_date && nextDate > rule.end_date
          );

          await supabase
            .from("recurring_rules")
            .update({
              next_run_date: nextDate,
              ...(shouldDeactivate ? { is_active: false } : {}),
            })
            .eq("id", rule.id);

          pathsToRevalidate.add("/recurring");
          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          results.push({ mutationId, ok: true });
          break;
        }

        case "bill:create": {
          const idCheck = uuidSchema.safeParse(payload.data.id);
          const parsed = billSchema.safeParse(payload.data);
          if (!idCheck.success || !parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: parsed.success
                ? "ID tagihan tidak valid."
                : parsed.error.issues[0]?.message ?? "Data tagihan tidak valid.",
            });
            break;
          }

          const { error } = await supabase.from("bills").insert({
            id: idCheck.data,
            ...parsed.data,
            created_by: user.id,
            status: "unpaid",
          });

          if (error) {
            if (error.code === "23505") {
              results.push({ mutationId, ok: true });
              break;
            }
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menambahkan tagihan.",
            });
            break;
          }

          pathsToRevalidate.add("/bills");
          pathsToRevalidate.add("/dashboard");
          results.push({ mutationId, ok: true });
          break;
        }

        case "bill:pay": {
          const parsed = payBillSchema.safeParse({
            bill_id: payload.billId,
            funding_account_id: payload.fundingAccountId,
            paid_date: payload.paidDate,
            transaction_id: payload.transaction.id,
          });
          if (!parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error:
                parsed.error.issues[0]?.message ??
                "Data pembayaran tagihan tidak valid.",
            });
            break;
          }

          const { data: bill } = await supabase
            .from("bills")
            .select(
              "id, workspace_id, account_id, category_id, title, amount, status, installment_number, installment_total, note"
            )
            .eq("id", parsed.data.bill_id)
            .single();

          if (!bill) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "Tagihan tidak ditemukan.",
            });
            break;
          }

          if (bill.status === "paid") {
            results.push({ mutationId, ok: true });
            break;
          }

          const isCreditBill = Boolean(bill.account_id);
          if (isCreditBill && bill.account_id === parsed.data.funding_account_id) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "Akun sumber pembayaran tidak boleh sama dengan akun tagihan.",
            });
            break;
          }

          const installmentSuffix =
            bill.installment_total > 1
              ? ` (Cicilan ${bill.installment_number}/${bill.installment_total})`
              : "";
          const txNote = `Bayar tagihan: ${bill.title}${installmentSuffix}`;

          const { error: txErr } = await supabase.from("transactions").insert({
            id: parsed.data.transaction_id,
            workspace_id: bill.workspace_id,
            created_by: user.id,
            type: isCreditBill ? "transfer" : "expense",
            account_id: parsed.data.funding_account_id,
            to_account_id: isCreditBill ? bill.account_id : null,
            category_id: isCreditBill ? null : bill.category_id,
            amount: Number(bill.amount),
            transaction_date: parsed.data.paid_date,
            payee: isCreditBill ? null : bill.title,
            note: txNote,
          });

          if (txErr && txErr.code !== "23505") {
            const isCrossCurrency = txErr.message?.includes("Cross-currency");
            results.push({
              mutationId,
              ok: false,
              fatal: Boolean(isCrossCurrency),
              error: isCrossCurrency
                ? "Mata uang akun sumber dan akun tagihan harus sama."
                : "Gagal mencatat transaksi pembayaran tagihan.",
            });
            break;
          }

          const { error: updateErr } = await supabase
            .from("bills")
            .update({
              status: "paid",
              paid_at: new Date().toISOString(),
              paid_transaction_id: parsed.data.transaction_id,
            })
            .eq("id", bill.id);

          if (updateErr) {
            results.push({
              mutationId,
              ok: false,
              error: "Transaksi tercatat, tetapi gagal memperbarui status tagihan.",
            });
            break;
          }

          pathsToRevalidate.add("/bills");
          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          results.push({ mutationId, ok: true });
          break;
        }

        case "bill:pay_bulk": {
          const parsed = payBulkBillsSchema.safeParse({
            bill_ids: payload.billIds,
            funding_account_id: payload.fundingAccountId,
            target_account_id: payload.targetAccountId,
            paid_date: payload.paidDate,
            transaction_id: payload.transaction.id,
          });
          if (!parsed.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error:
                parsed.error.issues[0]?.message ??
                "Data pembayaran massal tidak valid.",
            });
            break;
          }

          if (parsed.data.funding_account_id === parsed.data.target_account_id) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "Akun sumber pembayaran tidak boleh sama dengan akun tagihan.",
            });
            break;
          }

          const { data: targetBills } = await supabase
            .from("bills")
            .select("id, workspace_id, account_id, amount, status")
            .in("id", parsed.data.bill_ids)
            .eq("account_id", parsed.data.target_account_id)
            .eq("status", "unpaid");

          if (!targetBills || targetBills.length === 0) {
            results.push({ mutationId, ok: true });
            break;
          }

          const totalAmount = targetBills.reduce(
            (sum, b) => sum + Number(b.amount),
            0
          );
          const workspaceId = targetBills[0].workspace_id;

          const { error: txErr } = await supabase.from("transactions").insert({
            id: parsed.data.transaction_id,
            workspace_id: workspaceId,
            created_by: user.id,
            type: "transfer",
            account_id: parsed.data.funding_account_id,
            to_account_id: parsed.data.target_account_id,
            category_id: null,
            amount: Math.round(totalAmount * 100) / 100,
            transaction_date: parsed.data.paid_date,
            payee: null,
            note:
              payload.transaction.note ??
              `Bayar ${targetBills.length} tagihan sekaligus`,
          });

          if (txErr && txErr.code !== "23505") {
            const isCrossCurrency = txErr.message?.includes("Cross-currency");
            results.push({
              mutationId,
              ok: false,
              fatal: Boolean(isCrossCurrency),
              error: isCrossCurrency
                ? "Mata uang akun sumber dan akun tagihan harus sama."
                : "Gagal mencatat transfer pembayaran tagihan.",
            });
            break;
          }

          const idsToMarkPaid = targetBills.map((b) => b.id);
          const { error: updateErr } = await supabase
            .from("bills")
            .update({
              status: "paid",
              paid_at: new Date().toISOString(),
              paid_transaction_id: parsed.data.transaction_id,
            })
            .in("id", idsToMarkPaid);

          if (updateErr) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menandai tagihan sebagai lunas.",
            });
            break;
          }

          pathsToRevalidate.add("/bills");
          pathsToRevalidate.add("/transactions");
          pathsToRevalidate.add("/dashboard");
          pathsToRevalidate.add("/accounts");
          pathsToRevalidate.add("/budgets");
          pathsToRevalidate.add("/reports");
          results.push({ mutationId, ok: true });
          break;
        }

        case "bill:delete": {
          const idCheck = uuidSchema.safeParse(payload.id);
          if (!idCheck.success) {
            results.push({
              mutationId,
              ok: false,
              fatal: true,
              error: "ID tagihan tidak valid.",
            });
            break;
          }

          const { error } = await supabase
            .from("bills")
            .delete()
            .eq("id", idCheck.data);

          if (error) {
            results.push({
              mutationId,
              ok: false,
              error: "Gagal menghapus tagihan.",
            });
            break;
          }

          pathsToRevalidate.add("/bills");
          pathsToRevalidate.add("/dashboard");
          results.push({ mutationId, ok: true });
          break;
        }
      }
    } catch (err) {
      console.error("[api/sync_mutation_error]", {
        mutationId,
        userId: user.id,
        err: err instanceof Error ? err.message : "unknown",
      });
      results.push({
        mutationId,
        ok: false,
        error: "Terjadi kesalahan server saat menyimpan.",
      });
    }
  }

  for (const path of pathsToRevalidate) {
    revalidatePath(path);
  }

  return NextResponse.json(
    { results },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
