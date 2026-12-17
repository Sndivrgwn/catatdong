import { z } from "zod";

export const ACCOUNT_TYPES = [
  "cash",
  "bank",
  "ewallet",
  "credit_card",
  "paylater",
  "investment",
  "other",
] as const;

const optionalCreditLimitSchema = z.preprocess(
  (val) => {
    if (val === null || val === undefined) return null;
    if (typeof val === "string") {
      const cleaned = val.trim();
      return cleaned === "" ? null : cleaned;
    }
    return val;
  },
  z.coerce
    .number()
    .finite("Limit kredit harus berupa angka valid")
    .min(0, "Limit kredit tidak boleh negatif")
    .max(1_000_000_000_000, "Limit kredit melebihi batas maksimal")
    .refine(
      (n) => Math.round(n * 100) / 100 === n,
      "Maksimal 2 angka di belakang koma"
    )
    .nullable()
);

const optionalDayOfMonthSchema = z.preprocess(
  (val) => {
    if (val === null || val === undefined) return null;
    if (typeof val === "string") {
      const cleaned = val.trim();
      return cleaned === "" ? null : cleaned;
    }
    return val;
  },
  z.coerce
    .number()
    .int("Tanggal harus bilangan bulat")
    .min(1, "Tanggal minimal 1")
    .max(31, "Tanggal maksimal 31")
    .nullable()
);

const safeInitialBalanceSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      const cleaned = val.trim();
      return cleaned === "" ? 0 : cleaned;
    }
    return val ?? 0;
  },
  z.coerce
    .number()
    .finite("Saldo awal harus berupa angka valid")
    .min(-1_000_000_000_000, "Nominal terlalu kecil")
    .max(1_000_000_000_000, "Nominal melebihi batas maksimal")
    .refine(
      (n) => Math.round(n * 100) / 100 === n,
      "Maksimal 2 angka di belakang koma"
    )
);

export const accountSchema = z.object({
  workspace_id: z.string().uuid("Workspace tidak valid"),
  name: z
    .string()
    .trim()
    .min(1, "Nama akun wajib diisi")
    .max(60, "Nama akun maksimal 60 karakter"),
  type: z.enum(ACCOUNT_TYPES),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Kode mata uang harus 3 huruf (mis. IDR, USD)"),
  initial_balance: safeInitialBalanceSchema,
  credit_limit: optionalCreditLimitSchema.optional().default(null),
  billing_day: optionalDayOfMonthSchema.optional().default(null),
  due_day: optionalDayOfMonthSchema.optional().default(null),
});

export type AccountInput = z.infer<typeof accountSchema>;
