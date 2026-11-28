CREATE TABLE "pack_chunks" (
	"pack_id" text NOT NULL,
	"n" integer NOT NULL,
	"places" jsonb NOT NULL,
	CONSTRAINT "pack_chunks_pack_id_n_pk" PRIMARY KEY("pack_id","n")
);
--> statement-breakpoint
CREATE TABLE "packs" (
	"id" text PRIMARY KEY NOT NULL,
	"request_key" text NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"bbox" jsonb NOT NULL,
	"route" jsonb,
	"languages" jsonb NOT NULL,
	"place_count" integer DEFAULT 0 NOT NULL,
	"chunk_count" integer DEFAULT 0 NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"version" text NOT NULL,
	"status" text NOT NULL,
	"error" text,
	"built_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "packs_request_key_unique" UNIQUE("request_key")
);
--> statement-breakpoint
ALTER TABLE "pack_chunks" ADD CONSTRAINT "pack_chunks_pack_id_packs_id_fk" FOREIGN KEY ("pack_id") REFERENCES "public"."packs"("id") ON DELETE cascade ON UPDATE no action;