import { z } from "zod";

const safeBudgetAmountSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      const cleaned = val.trim();
      return cleaned === "" ? undefined : cleaned;
    }
    return val;
  },
  z.coerce
    .number()
    .finite("Nominal anggaran harus berupa angka valid")
    .min(0, "Nominal anggaran tidak boleh negatif")
    .max(1_000_000_000_000, "Nominal melebihi batas maksimal")
    .refine(
      (n) => Math.round(n * 100) / 100 === n,
      "Maksimal 2 angka di belakang koma"
    )
);

export const budgetSchema = z.object({
  workspace_id: z.string().uuid("Workspace tidak valid"),
  category_id: z.string().uuid("Kategori wajib dipilih"),
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Periode bulan tidak valid (YYYY-MM)")
    .transform((ym) => `${ym}-01`),
  amount: safeBudgetAmountSchema,
});

export type BudgetInput = z.infer<typeof budgetSchema>;
