CREATE TABLE "placement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"organisation_id" uuid NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "placement_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"status" text DEFAULT 'draft' NOT NULL,
	"answers" jsonb NOT NULL,
	"field_set_version" integer NOT NULL,
	"current_submission_id" uuid,
	"published_submission_id" uuid,
	"slug" text,
	CONSTRAINT "placement_number_unique" UNIQUE("number"),
	CONSTRAINT "placement_slug_unique" UNIQUE("slug"),
	CONSTRAINT "placement_status_known" CHECK ("placement"."status" in ('draft', 'submitted', 'under_review', 'changes_requested', 'published', 'archived')),
	CONSTRAINT "placement_submitted_unless_draft" CHECK (("placement"."status" = 'draft') = ("placement"."current_submission_id" IS NULL)),
	CONSTRAINT "placement_published_with_address" CHECK (("placement"."status" in ('published', 'archived')) = ("placement"."published_submission_id" IS NOT NULL)
        AND ("placement"."published_submission_id" IS NULL) = ("placement"."slug" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "placement_submission" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"placement_id" uuid NOT NULL,
	"submitted_by" uuid NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answers" jsonb NOT NULL,
	"field_set_version" integer NOT NULL,
	"decision" text,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"message_to_host" text,
	"internal_note" text,
	CONSTRAINT "placement_submission_of_placement" UNIQUE("id","placement_id"),
	CONSTRAINT "placement_submission_decision_known" CHECK ("placement_submission"."decision" in ('changes_requested', 'approved')),
	CONSTRAINT "placement_submission_decided" CHECK (("placement_submission"."decision" IS NULL) = ("placement_submission"."decided_by" IS NULL)
        AND ("placement_submission"."decision" IS NULL) = ("placement_submission"."decided_at" IS NULL)),
	CONSTRAINT "placement_submission_changes_explained" CHECK ("placement_submission"."decision" IS DISTINCT FROM 'changes_requested' OR "placement_submission"."message_to_host" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "placement" ADD CONSTRAINT "placement_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement" ADD CONSTRAINT "placement_current_submission_id_own" FOREIGN KEY ("current_submission_id","id") REFERENCES "public"."placement_submission"("id","placement_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement" ADD CONSTRAINT "placement_published_submission_id_own" FOREIGN KEY ("published_submission_id","id") REFERENCES "public"."placement_submission"("id","placement_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement_submission" ADD CONSTRAINT "placement_submission_placement_id_placement_id_fk" FOREIGN KEY ("placement_id") REFERENCES "public"."placement"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement_submission" ADD CONSTRAINT "placement_submission_submitted_by_user_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement_submission" ADD CONSTRAINT "placement_submission_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "placement_by_organisation" ON "placement" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "placement_submission_by_placement" ON "placement_submission" USING btree ("placement_id");