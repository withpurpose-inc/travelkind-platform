CREATE TABLE "conditions_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"label" text NOT NULL,
	"body_markdown" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_current" boolean DEFAULT false NOT NULL,
	CONSTRAINT "conditions_version_label_written" CHECK ("conditions_version"."label" ~ '\S'),
	CONSTRAINT "conditions_version_body_written" CHECK ("conditions_version"."body_markdown" ~ '\S')
);
--> statement-breakpoint
CREATE TABLE "host_agreement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"conditions_version_id" uuid NOT NULL,
	"signatory_name" text NOT NULL,
	"acknowledged" boolean NOT NULL,
	"signed_by_user_id" uuid NOT NULL,
	"signed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"details" jsonb NOT NULL,
	"details_field_set_version" integer NOT NULL,
	CONSTRAINT "host_agreement_once" UNIQUE("organisation_id","conditions_version_id"),
	CONSTRAINT "host_agreement_signatory_written" CHECK ("host_agreement"."signatory_name" ~ '\S'),
	CONSTRAINT "host_agreement_acknowledged" CHECK ("host_agreement"."acknowledged")
);
--> statement-breakpoint
CREATE TABLE "organisation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" text NOT NULL,
	"details" jsonb NOT NULL,
	"details_field_set_version" integer NOT NULL,
	"activated_at" timestamp with time zone,
	CONSTRAINT "organisation_status_known" CHECK ("organisation"."status" in ('draft', 'ready_to_sign', 'active')),
	CONSTRAINT "organisation_active_since" CHECK (("organisation"."status" = 'active') = ("organisation"."activated_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "organisation_member" (
	"organisation_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"member_role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organisation_member_organisation_id_user_id_pk" PRIMARY KEY("organisation_id","user_id"),
	CONSTRAINT "organisation_member_one_each" UNIQUE("user_id"),
	CONSTRAINT "organisation_member_role_known" CHECK ("organisation_member"."member_role" in ('owner', 'member'))
);
--> statement-breakpoint
ALTER TABLE "host_agreement" ADD CONSTRAINT "host_agreement_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_agreement" ADD CONSTRAINT "host_agreement_conditions_version_id_conditions_version_id_fk" FOREIGN KEY ("conditions_version_id") REFERENCES "public"."conditions_version"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_agreement" ADD CONSTRAINT "host_agreement_signed_by_user_id_user_id_fk" FOREIGN KEY ("signed_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organisation_member" ADD CONSTRAINT "organisation_member_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organisation_member" ADD CONSTRAINT "organisation_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conditions_version_one_current" ON "conditions_version" USING btree ("is_current") WHERE "conditions_version"."is_current";