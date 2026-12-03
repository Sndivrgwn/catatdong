import { z } from "zod";

export const RECURRENCE_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "yearly",
] as const;

const positiveAmountSchema = z.preprocess(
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

export const recurringRuleSchema = z
  .object({
    workspace_id: z.string().uuid("Workspace tidak valid"),
    account_id: z.string().uuid("Akun wajib dipilih"),
    category_id: z.string().uuid("Kategori tidak valid").optional().nullable(),
    type: z.enum(["income", "expense"]),
    amount: positiveAmountSchema,
    note: z.string().trim().max(500, "Catatan maksimal 500 karakter").optional().nullable(),
    frequency: z.enum(RECURRENCE_FREQUENCIES),
    interval_count: z.coerce
      .number()
      .int("Interval harus bilangan bulat")
      .min(1, "Interval minimal 1")
      .max(365, "Interval maksimal 365"),
    start_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai tidak valid"),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal berakhir tidak valid")
      .optional()
      .nullable(),
  })
  .refine((v) => !v.end_date || v.end_date >= v.start_date, {
    message: "Tanggal berakhir tidak boleh sebelum tanggal mulai",
    path: ["end_date"],
  });

export type RecurringRuleInput = z.infer<typeof recurringRuleSchema>;
