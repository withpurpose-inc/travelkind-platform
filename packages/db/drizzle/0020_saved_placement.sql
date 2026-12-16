CREATE TABLE "saved_placement" (
	"user_id" uuid NOT NULL,
	"placement_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_placement_user_id_placement_id_pk" PRIMARY KEY("user_id","placement_id")
);
--> statement-breakpoint
ALTER TABLE "saved_placement" ADD CONSTRAINT "saved_placement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_placement" ADD CONSTRAINT "saved_placement_placement_id_placement_id_fk" FOREIGN KEY ("placement_id") REFERENCES "public"."placement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saved_placement_by_user" ON "saved_placement" USING btree ("user_id","created_at");