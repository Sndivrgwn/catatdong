import { z } from "zod";

const safeAmountSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      const cleaned = val.trim();
      return cleaned === "" ? undefined : cleaned;
    }
    return val;
  },
  z.coerce
    .number()
    .finite("Nominal harus berupa angka valid")
    .positive("Nominal harus lebih dari 0")
    .max(1_000_000_000_000, "Nominal melebihi batas maksimal")
    .refine(
      (n) => Math.round(n * 100) / 100 === n,
      "Maksimal 2 angka di belakang koma"
    )
);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid (YYYY-MM-DD)");

export const billSchema = z
  .object({
    workspace_id: z.string().uuid("Workspace tidak valid"),
    account_id: z.string().uuid("Akun tidak valid").optional().nullable(),
    transaction_id: z
      .string()
      .uuid("Transaksi tidak valid")
      .optional()
      .nullable(),
    category_id: z.string().uuid("Kategori tidak valid").optional().nullable(),
    title: z
      .string()
      .trim()
      .min(1, "Judul tagihan wajib diisi")
      .max(120, "Judul tagihan maksimal 120 karakter"),
    amount: safeAmountSchema,
    due_date: isoDateSchema,
    installment_number: z.coerce.number().int().min(1).max(36).default(1),
    installment_total: z.coerce.number().int().min(1).max(36).default(1),
    note: z.string().trim().max(500, "Catatan maksimal 500 karakter").optional().nullable(),
  })
  .refine((v) => v.installment_total >= v.installment_number, {
    message: "Total cicilan tidak boleh lebih kecil dari cicilan ke-N",
    path: ["installment_total"],
  });

export const payBillSchema = z.object({
  bill_id: z.string().uuid("ID tagihan tidak valid"),
  funding_account_id: z.string().uuid("Akun sumber pembayaran wajib dipilih"),
  paid_date: isoDateSchema,
  transaction_id: z.string().uuid("ID transaksi pembayaran tidak valid"),
});

export const payBulkBillsSchema = z.object({
  bill_ids: z.array(z.string().uuid()).min(1).max(100),
  funding_account_id: z.string().uuid("Akun sumber pembayaran wajib dipilih"),
  target_account_id: z.string().uuid("Akun tagihan tidak valid"),
  paid_date: isoDateSchema,
  transaction_id: z.string().uuid("ID transaksi pembayaran tidak valid"),
});

export type BillInput = z.infer<typeof billSchema>;
export type PayBillInput = z.infer<typeof payBillSchema>;
