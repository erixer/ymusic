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

export const trackIdParamsSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{11}$/, "Invalid YouTube video ID")
});

export const saveTrackBodySchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{11}$/, "Invalid YouTube video ID"),
  title: z.string().trim().min(1, "Track title is required").max(300),
  channelTitle: z.string().trim().max(200).optional().default("Unknown artist"),
  description: z.string().max(2000).optional().default(""),
  thumbnail: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("https://"), "Thumbnail must be HTTPS")
    .optional()
    .default(""),
  publishedAt: z.string().nullable().optional().default(null),
  viewCount: z.string().nullable().optional().default(null),
  url: z
    .string()
    .trim()
    .regex(/^https:\/\/www\.youtube\.com\/watch\?v=[a-zA-Z0-9_-]{11}$/, "Invalid YouTube URL")
    .optional()
});
