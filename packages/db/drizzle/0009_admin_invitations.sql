CREATE TABLE "admin_invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"invited_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"settled_at" timestamp with time zone,
	CONSTRAINT "admin_invitation_status_known" CHECK ("admin_invitation"."status" in ('pending', 'accepted', 'withdrawn', 'expired')),
	CONSTRAINT "admin_invitation_email_normalised" CHECK ("admin_invitation"."email" = lower("admin_invitation"."email") AND "admin_invitation"."email" ~ '^[!-~]+$'),
	CONSTRAINT "admin_invitation_settled_when_not_pending" CHECK (("admin_invitation"."status" = 'pending') = ("admin_invitation"."settled_at" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "admin_invitation" ADD CONSTRAINT "admin_invitation_invited_by_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_invitation_one_pending" ON "admin_invitation" USING btree ("email") WHERE "admin_invitation"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "admin_invitation_created" ON "admin_invitation" USING btree ("created_at");