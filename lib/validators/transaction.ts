import { z } from "zod";

export const TRANSACTION_TYPES = ["income", "expense", "transfer"] as const;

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

export const transactionSchema = z
  .object({
    workspace_id: z.string().uuid("Workspace tidak valid"),
    type: z.enum(TRANSACTION_TYPES),
    account_id: z.string().uuid("Akun asal wajib dipilih"),
    to_account_id: z
      .string()
      .uuid("Akun tujuan tidak valid")
      .optional()
      .nullable(),
    category_id: z
      .string()
      .uuid("Kategori tidak valid")
      .optional()
      .nullable(),
    amount: safeAmountSchema,
    transaction_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid (YYYY-MM-DD)"),
    payee: z.string().trim().max(100, "Maksimal 100 karakter").optional().nullable(),
    note: z.string().trim().max(500, "Maksimal 500 karakter").optional().nullable(),
  })
  .refine(
    (v) =>
      v.type !== "transfer" ||
      (Boolean(v.to_account_id) && v.to_account_id !== v.account_id),
    {
      message: "Akun tujuan transfer harus dipilih dan berbeda dari akun asal",
      path: ["to_account_id"],
    }
  )
  .refine((v) => v.type !== "transfer" || !v.category_id, {
    message: "Transaksi transfer tidak menggunakan kategori",
    path: ["category_id"],
  });

export type TransactionInput = z.infer<typeof transactionSchema>;
