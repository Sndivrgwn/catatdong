import { generateClientUuid } from "@/lib/optimistic/storage";
import type { OptimisticBillRecord } from "@/lib/optimistic/types";

export function isCreditAccountType(type?: string | null): boolean {
  return type === "paylater" || type === "credit_card";
}

function daysInMonth(year: number, monthIndexZeroBased: number): number {
  return new Date(year, monthIndexZeroBased + 1, 0).getDate();
}

export function formatIsoDate(year: number, monthIndexZeroBased: number, day: number): string {
  const clampedDay = Math.min(day, daysInMonth(year, monthIndexZeroBased));
  const y = String(year).padStart(4, "0");
  const m = String(monthIndexZeroBased + 1).padStart(2, "0");
  const d = String(clampedDay).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Tambah N bulan ke tanggal ISO (YYYY-MM-DD), dengan clamping akhir bulan
 * (mis. 31 Jan + 1 bulan -> 28/29 Feb).
 */
export function addMonthsIso(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  return formatIsoDate(targetYear, targetMonth, d);
}

/**
 * Hitung tanggal jatuh tempo pertama untuk transaksi PayLater / Kartu Kredit
 * berdasarkan tanggal transaksi, tanggal cetak tagihan (billingDay), dan tanggal jatuh tempo (dueDay).
 */
export function computeFirstDueDate(
  txDateIso: string,
  billingDay?: number | null,
  dueDay?: number | null
): string {
  const [y, m, d] = txDateIso.split("-").map(Number);
  const baseMonthIndex = m - 1;

  if (!dueDay || dueDay < 1 || dueDay > 31) {
    return addMonthsIso(txDateIso, 1);
  }

  if (billingDay && billingDay >= 1 && billingDay <= 31) {
    // Jika transaksi terjadi setelah tanggal cetak, masuk siklus bulan berikutnya
    const statementOffset = d > billingDay ? 1 : 0;
    // Jika tanggal jatuh tempo <= tanggal cetak (mis. cetak tgl 25, jatuh tempo tgl 10),
    // jatuh tempo berada di bulan setelah tanggal cetak.
    const dueAfterStatementOffset = dueDay <= billingDay ? 1 : 0;
    const totalOffset = statementOffset + dueAfterStatementOffset;

    const totalMonths = y * 12 + baseMonthIndex + totalOffset;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = ((totalMonths % 12) + 12) % 12;
    return formatIsoDate(targetYear, targetMonth, dueDay);
  }

  // Tanpa tanggal cetak: jika tanggal transaksi < dueDay, jatuh tempo bulan ini;
  // jika >= dueDay, jatuh tempo bulan depan.
  const monthOffset = d < dueDay ? 0 : 1;
  const totalMonths = y * 12 + baseMonthIndex + monthOffset;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  return formatIsoDate(targetYear, targetMonth, dueDay);
}

/**
 * Hitung selisih hari antara isoDate dan todayIso.
 * Negatif = sudah lewat jatuh tempo (terlambat).
 */
export function getDaysUntil(isoDate: string, todayIso: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date(ty, tm - 1, td);
  return Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

/**
 * Bagi nominal total menjadi `installmentTotal` cicilan yang jumlah totalnya persis sama
 * (sisa pembulatan ditambahkan pada cicilan pertama).
 */
export function splitInstallmentAmounts(
  totalAmount: number,
  installmentTotal: number,
  currency: string
): number[] {
  const safeTotal = Math.max(1, Math.min(36, Math.floor(installmentTotal)));
  if (safeTotal === 1) return [totalAmount];

  const isZeroDecimal = currency === "IDR";
  const factor = isZeroDecimal ? 1 : 100;
  const scaledTotal = Math.round(totalAmount * factor);
  const baseScaled = Math.floor(scaledTotal / safeTotal);
  const remainder = scaledTotal - baseScaled * safeTotal;

  const amounts: number[] = [];
  for (let i = 0; i < safeTotal; i += 1) {
    const scaled = i === 0 ? baseScaled + remainder : baseScaled;
    amounts.push(scaled / factor);
  }
  return amounts;
}

/**
 * Bangun daftar OptimisticBillRecord dari satu transaksi PayLater / Kartu Kredit.
 */
export function buildBillsForCreditTransaction(params: {
  workspaceId: string;
  transactionId: string;
  accountId: string;
  accountName: string;
  accountType: string;
  currency: string;
  categoryId: string | null;
  categoryName: string | null;
  title: string;
  totalAmount: number;
  firstDueDate: string;
  installmentTotal: number;
  note: string | null;
}): OptimisticBillRecord[] {
  const safeInstallments = Math.max(
    1,
    Math.min(36, Math.floor(params.installmentTotal))
  );
  const amounts = splitInstallmentAmounts(
    params.totalAmount,
    safeInstallments,
    params.currency
  );

  return amounts.map((amt, index) => ({
    id: generateClientUuid(),
    workspace_id: params.workspaceId,
    account_id: params.accountId,
    transaction_id: params.transactionId,
    category_id: params.categoryId,
    title: params.title,
    amount: amt,
    due_date: addMonthsIso(params.firstDueDate, index),
    status: "unpaid",
    installment_number: index + 1,
    installment_total: safeInstallments,
    note: params.note,
    paid_at: null,
    paid_transaction_id: null,
    accountName: params.accountName,
    accountType: params.accountType,
    categoryName: params.categoryName,
    currency: params.currency,
  }));
}
