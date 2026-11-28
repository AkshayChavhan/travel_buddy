import { integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { Place } from "@/lib/domain/place";

// Server-side cache of built packs. One Postgres dialect everywhere: PGlite
// (embedded) in development and tests, Neon in production, same schema.

export const packs = pgTable("packs", {
  id: text("id").primaryKey(), // "region:<hash>" or "corridor:<hash>"
  requestKey: text("request_key").notNull().unique(), // normalised request, so a repeat request reuses the pack
  type: text("type").notNull(), // region | corridor | city
  name: text("name").notNull(),
  bbox: jsonb("bbox").$type<[number, number, number, number]>().notNull(), // [west, south, east, north]
  route: jsonb("route").$type<Array<[number, number]>>(), // simplified polyline for corridors, [lng, lat]
  languages: jsonb("languages").$type<string[]>().notNull(),
  placeCount: integer("place_count").notNull().default(0),
  chunkCount: integer("chunk_count").notNull().default(0),
  sizeBytes: integer("size_bytes").notNull().default(0),
  version: text("version").notNull(),
  status: text("status").notNull(), // building | ready | error
  error: text("error"),
  builtAt: timestamp("built_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packChunks = pgTable(
  "pack_chunks",
  {
    packId: text("pack_id").notNull().references(() => packs.id, { onDelete: "cascade" }),
    n: integer("n").notNull(),
    places: jsonb("places").$type<Place[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.packId, t.n] })],
);

export type PackRow = typeof packs.$inferSelect;
