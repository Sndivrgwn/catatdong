import { z } from "zod";

export const CATEGORY_TYPES = ["income", "expense"] as const;

export const categorySchema = z.object({
  workspace_id: z.string().uuid("Workspace tidak valid"),
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(60, "Nama kategori maksimal 60 karakter"),
  type: z.enum(CATEGORY_TYPES),
  icon: z.string().trim().max(40).optional().nullable(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Format warna harus hex (mis. #10b981)")
    .optional()
    .nullable(),
});

export type CategoryInput = z.infer<typeof categorySchema>;
