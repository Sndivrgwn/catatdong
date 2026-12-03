import { z } from "zod";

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

export const goalSchema = z.object({
  workspace_id: z.string().uuid("Workspace tidak valid"),
  name: z
    .string()
    .trim()
    .min(1, "Nama tujuan tabungan wajib diisi")
    .max(60, "Nama tujuan maksimal 60 karakter"),
  target_amount: positiveAmountSchema,
  target_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid")
    .optional()
    .nullable(),
});

export const goalContributionSchema = z.object({
  workspace_id: z.string().uuid("Workspace tidak valid"),
  goal_id: z.string().uuid("Tujuan tabungan tidak valid"),
  direction: z.enum(["deposit", "withdraw"]),
  amount: positiveAmountSchema,
  contributed_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional().nullable(),
});
