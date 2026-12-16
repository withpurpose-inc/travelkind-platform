CREATE TABLE "taxonomy_term" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"retired" boolean DEFAULT false NOT NULL,
	CONSTRAINT "taxonomy_term_key_once" UNIQUE("kind","key"),
	CONSTRAINT "taxonomy_term_kind_known" CHECK ("taxonomy_term"."kind" in ('expertise')),
	CONSTRAINT "taxonomy_term_label_not_blank" CHECK (btrim("taxonomy_term"."label") <> '')
);
--> statement-breakpoint
ALTER TABLE "content_history" DROP CONSTRAINT "content_history_subject_known";--> statement-breakpoint
ALTER TABLE "content_history" ADD CONSTRAINT "content_history_subject_known" CHECK ("content_history"."subject_type" in ('content_block', 'content_override', 'taxonomy_term'));
--> statement-breakpoint
-- A term is retired, never removed: answers name it by its key.
CREATE TRIGGER "taxonomy_term_not_removed" BEFORE DELETE ON "taxonomy_term"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "taxonomy_term_not_emptied" BEFORE TRUNCATE ON "taxonomy_term"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
