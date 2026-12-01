CREATE TABLE "content_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb NOT NULL,
	"changed_by" uuid,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_history_version_once" UNIQUE("subject_type","subject_id","version"),
	CONSTRAINT "content_history_subject_known" CHECK ("content_history"."subject_type" in ('content_block', 'content_override'))
);
--> statement-breakpoint
ALTER TABLE "content_history" ADD CONSTRAINT "content_history_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;