import { z } from "zod";

export const playEventBodySchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{11}$/, "Invalid YouTube video ID"),
  title: z.string().trim().min(1, "Track title is required").max(300),
  channelTitle: z.string().trim().max(200).optional().default("Unknown artist"),
  thumbnail: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("https://"), "Thumbnail must be HTTPS")
    .optional()
    .default(""),
  genre: z.string().trim().max(60).optional().default("Music")
});
