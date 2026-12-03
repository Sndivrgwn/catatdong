import { z } from "zod";

export const SUPPORTED_CURRENCIES = ["IDR", "USD", "SGD", "EUR"] as const;
export const SUPPORTED_LOCALES = ["id-ID", "en-US", "en-SG"] as const;
export const SUPPORTED_TIMEZONES = [
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
  "Asia/Singapore",
  "UTC",
] as const;

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Nama lengkap wajib diisi")
    .max(80, "Nama lengkap maksimal 80 karakter"),
  default_currency: z.enum(SUPPORTED_CURRENCIES),
  locale: z.enum(SUPPORTED_LOCALES),
  timezone: z.enum(SUPPORTED_TIMEZONES),
});

export type ProfileInput = z.infer<typeof profileSchema>;
