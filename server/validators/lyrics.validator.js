import { z } from "zod";

export const lyricsQuerySchema = z.object({
  title: z
    .string({ error: "Track title is required" })
    .trim()
    .min(1, "Track title is required")
    .max(200, "Track title is too long"),
  artist: z.string().trim().max(120).optional().default(""),
  duration: z.coerce.number().positive().max(7200).optional()
});
