import { z } from "zod";

// Shared vocabulary for the whole app: the server's pack builder produces these
// shapes, the phone stores and reads them. Zod gives runtime validation at the
// boundary (downloaded JSON) and the TypeScript types for free.

export const CATEGORIES = [
  "fort",
  "palace",
  "monument",
  "temple",
  "mosque",
  "church",
  "gurudwara",
  "museum",
  "science",
  "cave",
  "park",
  "wildlife",
  "waterfall",
  "lake",
  "dam",
  "viewpoint",
  "beach",
  "market",
  "food",
  "memorial",
  "unesco",
  "other",
] as const;
export const CategorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof CategorySchema>;

// Narration text in one language. `famousFor` is spoken while driving,
// `teaser` while walking, `script` on demand when stopped (PLAN 4.2).
export const NarrationSchema = z.object({
  famousFor: z.string().max(200),
  teaser: z.string(),
  script: z.string(),
});
export type Narration = z.infer<typeof NarrationSchema>;

export const PlaceSchema = z.object({
  id: z.string(), // "osm:n123" or "wd:Q456"
  packIds: z.array(z.string()).default([]), // a place can belong to several downloaded packs
  name: z.string(),
  localName: z.string().optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  geohash: z.string().min(1), // precision 7 (~150 m cells); prefixes give coarser lookups
  category: CategorySchema,
  // English narration is required; other languages are keyed by BCP 47 code.
  en: NarrationSchema,
  translations: z.record(z.string(), NarrationSchema).default({}),
  facts: z
    .object({
      built: z.string().optional(),
      by: z.string().optional(),
      heritage: z.array(z.string()).optional(),
      style: z.string().optional(),
      religion: z.string().optional(),
      area: z.string().optional(),
      elevation: z.string().optional(),
    })
    .default({}),
  practical: z
    .object({
      hours: z.string().optional(),
      fee: z.string().optional(),
      bestTime: z.string().optional(),
      website: z.string().optional(),
    })
    .default({}),
  images: z.array(z.string().url()).default([]),
  score: z.number().min(0).max(100), // importance 0..100, drives announce thresholds
  visibleFromRoadKm: z.number().optional(),
  sources: z
    .object({
      wikidata: z.string().optional(),
      wikipedia: z.string().optional(),
      osm: z.string().optional(),
    })
    .default({}),
});
export type Place = z.infer<typeof PlaceSchema>;
