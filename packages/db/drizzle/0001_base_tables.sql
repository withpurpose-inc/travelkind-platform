CREATE TABLE "audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"actor_role" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" "inet",
	CONSTRAINT "audit_event_actor_role_known" CHECK ("audit_event"."actor_role" in ('volunteer', 'host_member', 'admin', 'system'))
);
--> statement-breakpoint
CREATE TABLE "content_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"key" text NOT NULL,
	"body" text NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "content_block_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "content_override" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"field_set_key" text NOT NULL,
	"target" text NOT NULL,
	"target_key" text NOT NULL,
	"label" text,
	"prompt" text,
	"guidance" text,
	"updated_by" uuid,
	CONSTRAINT "content_override_target_once" UNIQUE("field_set_key","target","target_key"),
	CONSTRAINT "content_override_field_set_known" CHECK ("content_override"."field_set_key" in ('organisation_details', 'placement', 'application')),
	CONSTRAINT "content_override_target_known" CHECK ("content_override"."target" in ('section', 'field'))
);
--> statement-breakpoint
CREATE TABLE "field_set" (
	"key" text NOT NULL,
	"version" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "field_set_key_version_pk" PRIMARY KEY("key","version"),
	CONSTRAINT "field_set_key_known" CHECK ("field_set"."key" in ('organisation_details', 'placement', 'application')),
	CONSTRAINT "field_set_version_positive" CHECK ("field_set"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "auth_identity" (
	"user_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"subject" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_identity_provider_subject_pk" PRIMARY KEY("provider","subject")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"email" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"name" text,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_email_normalised" CHECK ("user"."email" = lower("user"."email") AND "user"."email" ~ '^[!-~]+$')
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "user_role_user_id_role_pk" PRIMARY KEY("user_id","role"),
	CONSTRAINT "user_role_known" CHECK ("user_role"."role" in ('volunteer', 'host_member', 'admin'))
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"event_type" text NOT NULL,
	"dedupe_key" text,
	"recipient_user_id" uuid,
	"recipient_email" text NOT NULL,
	"role" text NOT NULL,
	"template_key" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"purpose" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"provider" text,
	"provider_message_id" text,
	"sent_at" timestamp with time zone,
	"error" text,
	CONSTRAINT "notification_dedupe_key_unique" UNIQUE("dedupe_key"),
	CONSTRAINT "notification_role_known" CHECK ("notification"."role" in ('volunteer', 'host_member', 'admin')),
	CONSTRAINT "notification_purpose_known" CHECK ("notification"."purpose" in ('action', 'information')),
	CONSTRAINT "notification_status_known" CHECK ("notification"."status" in ('queued', 'sent', 'failed', 'suppressed'))
);
--> statement-breakpoint
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_block" ADD CONSTRAINT "content_block_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_override" ADD CONSTRAINT "content_override_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_identity" ADD CONSTRAINT "auth_identity_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_recipient_user_id_user_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_event_entity" ON "audit_event" USING btree ("entity_type","entity_id","at");--> statement-breakpoint
CREATE INDEX "auth_identity_user_id" ON "auth_identity" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notification_status_created_at" ON "notification" USING btree ("status","created_at");