import { z } from "zod";

export const searchQuerySchema = z.object({
  q: z
    .string({ error: "Masukkan minimal 2 karakter untuk pencarian." })
    .trim()
    .min(2, "Masukkan minimal 2 karakter untuk pencarian.")
    .max(120, "Kata kunci pencarian maksimal 120 karakter."),
  pageToken: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Invalid pageToken format")
    .optional()
});

export const trendingQuerySchema = z.object({
  region: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Region must be a 2-letter ISO country code")
    .default("ID")
});

export const recommendQuerySchema = z.object({
  seed: z
    .string()
    .trim()
    .min(2, "Seed must be at least 2 characters")
    .max(100, "Seed must be at most 100 characters")
    .default("popular music Indonesia")
});
