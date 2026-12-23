import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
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

// ---- Accounts (topic 10) ----------------------------------------------------
// The four tables Auth.js's Drizzle adapter expects, with our column names.
// `createdAt` on users is when the 10-day trial starts.

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

// Unused with JWT sessions, but the adapter interface requires it.
export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(), // the email address
    token: text("token").notNull(), // hashed by Auth.js before it gets here
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

export type UserRow = typeof users.$inferSelect;

// One subscription per user, mirroring Razorpay's own status words. No row
// means the user is on the free trial (PLAN 6A.3).
export const subscriptions = pgTable("subscriptions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  razorpaySubscriptionId: text("razorpay_subscription_id").unique(),
  razorpayCustomerId: text("razorpay_customer_id"),
  planId: text("plan_id"),
  status: text("status").notNull(), // created | authenticated | active | pending | halted | cancelled | completed | expired
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SubscriptionRow = typeof subscriptions.$inferSelect;

// Every webhook Razorpay sends, stored before it is applied. The primary key
// is Razorpay's own event id, which makes a redelivery a no-op.
export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<unknown>().notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  applied: boolean("applied").notNull().default(false),
});

// ---- LLM narrations (topic 11) ------------------------------------------------
// The polished lines per place and language. inputHash is the hash of the text
// the model saw, so a changed article (or model) is polished again.
export const narrations = pgTable(
  "narrations",
  {
    placeId: text("place_id").notNull(),
    lang: text("lang").notNull(),
    famousFor: text("famous_for").notNull(),
    teaser: text("teaser").notNull(),
    script: text("script").notNull(),
    model: text("model").notNull(),
    inputHash: text("input_hash").notNull(),
    confidence: text("confidence").notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.placeId, t.lang] })],
);
export type NarrationRow = typeof narrations.$inferSelect;

// A submitted Message Batch for one pack: which custom id is which place, so
// the results can be applied later, from any machine with the database.
export const polishJobs = pgTable("polish_jobs", {
  id: text("id").primaryKey(), // the Anthropic batch id
  packId: text("pack_id").notNull(),
  model: text("model").notNull(),
  status: text("status").notNull(), // submitted | applied | failed
  requests: jsonb("requests").$type<Array<{ customId: string; placeId: string; inputHash: string }>>().notNull(),
  succeeded: integer("succeeded").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  costUsd: text("cost_usd").notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  appliedAt: timestamp("applied_at", { withTimezone: true }),
});
export type PolishJobRow = typeof polishJobs.$inferSelect;
