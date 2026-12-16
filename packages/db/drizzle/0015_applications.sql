CREATE TABLE "application" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"placement_id" uuid NOT NULL,
	"volunteer_id" uuid NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "application_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"status" text DEFAULT 'draft' NOT NULL,
	"answers" jsonb NOT NULL,
	"field_set_version" integer NOT NULL,
	"placement_submission_id" uuid NOT NULL,
	"submitted_at" timestamp with time zone,
	"host_decided_at" timestamp with time zone,
	"volunteer_decided_at" timestamp with time zone,
	"decision_message" text,
	CONSTRAINT "application_number_unique" UNIQUE("number"),
	CONSTRAINT "application_once_per_placement" UNIQUE("placement_id","volunteer_id"),
	CONSTRAINT "application_status_known" CHECK ("application"."status" in ('draft', 'submitted', 'selected', 'not_selected', 'declined', 'withdrawn', 'committed', 'paid', 'cancelled')),
	CONSTRAINT "application_sent_unless_draft" CHECK (("application"."status" = 'draft') = ("application"."submitted_at" IS NULL)),
	CONSTRAINT "application_decided_when_sent" CHECK ("application"."host_decided_at" IS NULL OR "application"."submitted_at" IS NOT NULL),
	CONSTRAINT "application_refusal_explained" CHECK ("application"."status" <> 'not_selected' OR "application"."decision_message" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "application_support_note" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"admin_user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "application" ADD CONSTRAINT "application_placement_id_placement_id_fk" FOREIGN KEY ("placement_id") REFERENCES "public"."placement"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application" ADD CONSTRAINT "application_volunteer_id_user_id_fk" FOREIGN KEY ("volunteer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application" ADD CONSTRAINT "application_placement_submission_own" FOREIGN KEY ("placement_submission_id","placement_id") REFERENCES "public"."placement_submission"("id","placement_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_support_note" ADD CONSTRAINT "application_support_note_application_id_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."application"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_support_note" ADD CONSTRAINT "application_support_note_admin_user_id_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "application_by_volunteer" ON "application" USING btree ("volunteer_id");--> statement-breakpoint
CREATE INDEX "application_support_note_by_application" ON "application_support_note" USING btree ("application_id");--> statement-breakpoint
-- An application that was sent is a record of what a Volunteer said and what a
-- Host decided: it is kept. Only a draft, which has been sent to no one, can be
-- thrown away (docs/03 §3).
CREATE TRIGGER "application_sent_kept" BEFORE DELETE ON "application"
  FOR EACH ROW WHEN (OLD."status" <> 'draft') EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "application_not_emptied" BEFORE TRUNCATE ON "application"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
