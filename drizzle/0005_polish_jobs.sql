CREATE TABLE "polish_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"pack_id" text NOT NULL,
	"model" text NOT NULL,
	"status" text NOT NULL,
	"requests" jsonb NOT NULL,
	"succeeded" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"cost_usd" text DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_at" timestamp with time zone
);
