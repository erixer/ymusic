import { z } from "zod";

export const lyricsQuerySchema = z.object({
  videoId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{11}$/, "Invalid YouTube video ID")
    .optional(),
  title: z
    .string({ error: "Track title is required" })
    .trim()
    .min(1, "Track title is required")
    .max(200, "Track title is too long"),
  artist: z.string().trim().max(120).optional().default(""),
  duration: z.coerce.number().positive().max(7200).optional()
});
