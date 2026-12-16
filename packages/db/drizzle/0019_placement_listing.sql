-- What a visitor searches by. Filled as a placement is published, and for those
-- already published by the release step, which makes every listing again.
CREATE TABLE "placement_listing" (
	"placement_id" uuid PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"mode" text,
	"location" text,
	"expertise" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', "text")) STORED
);
--> statement-breakpoint
ALTER TABLE "placement_listing" ADD CONSTRAINT "placement_listing_placement_id_placement_id_fk" FOREIGN KEY ("placement_id") REFERENCES "public"."placement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "placement_listing_search" ON "placement_listing" USING gin ("search");--> statement-breakpoint
CREATE INDEX "placement_listing_expertise" ON "placement_listing" USING gin ("expertise");--> statement-breakpoint
CREATE INDEX "placement_listing_mode" ON "placement_listing" USING btree ("mode");