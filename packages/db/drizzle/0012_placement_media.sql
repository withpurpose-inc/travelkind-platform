ALTER TABLE "placement" ADD CONSTRAINT "placement_of_organisation" UNIQUE("id","organisation_id");
--> statement-breakpoint
CREATE TABLE "placement_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"placement_id" uuid,
	"kind" text NOT NULL,
	"slot" integer,
	"content_type" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"alt_text" text NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "placement_media_one_photo_per_slot" UNIQUE("placement_id","slot"),
	CONSTRAINT "placement_media_kind_known" CHECK ("placement_media"."kind" in ('logo', 'photo')),
	CONSTRAINT "placement_media_type_known" CHECK ("placement_media"."content_type" in ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "placement_media_placed_as_its_kind" CHECK (("placement_media"."kind" = 'logo' AND "placement_media"."placement_id" IS NULL AND "placement_media"."slot" IS NULL)
        OR ("placement_media"."kind" = 'photo' AND "placement_media"."placement_id" IS NOT NULL
          AND "placement_media"."slot" IS NOT NULL
          AND "placement_media"."slot" in (1, 2))),
	CONSTRAINT "placement_media_sized" CHECK ("placement_media"."width" > 0 AND "placement_media"."height" > 0),
	CONSTRAINT "placement_media_described" CHECK (length(btrim("placement_media"."alt_text")) BETWEEN 1 AND 250)
);
--> statement-breakpoint
ALTER TABLE "placement_media" ADD CONSTRAINT "placement_media_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement_media" ADD CONSTRAINT "placement_media_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placement_media" ADD CONSTRAINT "placement_media_placement_own" FOREIGN KEY ("placement_id","organisation_id") REFERENCES "public"."placement"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "placement_media_one_logo" ON "placement_media" USING btree ("organisation_id") WHERE "placement_media"."kind" = 'logo';
