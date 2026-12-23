CREATE TABLE "narrations" (
	"place_id" text NOT NULL,
	"lang" text NOT NULL,
	"famous_for" text NOT NULL,
	"teaser" text NOT NULL,
	"script" text NOT NULL,
	"model" text NOT NULL,
	"input_hash" text NOT NULL,
	"confidence" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "narrations_place_id_lang_pk" PRIMARY KEY("place_id","lang")
);
