import { z } from "zod";
import {
  MAX_PLAYLIST_NAME_LENGTH,
  MAX_SEARCH_QUERY_LENGTH,
  MIN_SEARCH_QUERY_LENGTH
} from "../constants/app.constants.js";

export const videoIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{11}$/, "Invalid YouTube video ID");

export const searchInputSchema = z
  .string()
  .trim()
  .min(MIN_SEARCH_QUERY_LENGTH, `Enter at least ${MIN_SEARCH_QUERY_LENGTH} characters to search.`)
  .max(MAX_SEARCH_QUERY_LENGTH, `Search query cannot exceed ${MAX_SEARCH_QUERY_LENGTH} characters.`);

export const playlistNameSchema = z
  .string()
  .trim()
  .min(1, "Playlist name is required.")
  .max(MAX_PLAYLIST_NAME_LENGTH, `Playlist name cannot exceed ${MAX_PLAYLIST_NAME_LENGTH} characters.`);

export const authCredentialsSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters.")
});

export const passwordResetSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.")
});

export const trackSchema = z.object({
  id: videoIdSchema,
  title: z.string().trim().min(1).max(300),
  channelTitle: z.string().trim().max(200).default("Unknown artist"),
  thumbnail: z.string().url().startsWith("https://").or(z.literal("")).default(""),
  url: z.string().url().startsWith("https://").optional()
});
