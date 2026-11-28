import { z } from "zod";

export const PackTypeSchema = z.enum(["region", "corridor", "city"]);
export type PackType = z.infer<typeof PackTypeSchema>;

// What the server publishes first; the phone downloads this, then the place
// chunks it lists. Kept small so a dropped connection costs little.
export const PackManifestSchema = z.object({
  id: z.string(),
  type: PackTypeSchema,
  name: z.string(),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]), // [west, south, east, north]
  placeCount: z.number().int().nonnegative(),
  chunkCount: z.number().int().nonnegative(),
  sizeBytes: z.number().int().nonnegative(),
  version: z.string(),
  builtAt: z.string(), // ISO date
  languages: z.array(z.string()), // e.g. ["en", "hi"]
  tiles: z.object({ url: z.string(), sizeBytes: z.number().int().nonnegative() }).optional(),
});
export type PackManifest = z.infer<typeof PackManifestSchema>;

export const PackStatusSchema = z.enum(["downloading", "paused", "ready", "error"]);
export type PackStatus = z.infer<typeof PackStatusSchema>;

// The manifest plus what the phone knows about its own copy.
export type Pack = PackManifest & {
  status: PackStatus;
  chunksDone: number;
  downloadedAt?: string;
  error?: string;
  // Map tiles (topic 09), filled in by the phone after the places arrive.
  tilesTotal?: number;
  tilesDone?: number;
  tilesBytes?: number;
};
