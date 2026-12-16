CREATE TABLE "fee_setting" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"days_after_commitment" integer NOT NULL,
	"effective_from" timestamp with time zone NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fee_setting_amount_allowed" CHECK ("fee_setting"."amount_minor" > 0 AND "fee_setting"."amount_minor" <= 10000000),
	CONSTRAINT "fee_setting_currency_known" CHECK ("fee_setting"."currency" in ('USD', 'GBP', 'EUR')),
	CONSTRAINT "fee_setting_days_allowed" CHECK ("fee_setting"."days_after_commitment" BETWEEN 0 AND 365)
);
--> statement-breakpoint
ALTER TABLE "fee_setting" ADD CONSTRAINT "fee_setting_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fee_setting_effective_from_idx" ON "fee_setting" USING btree ("effective_from","created_at");--> statement-breakpoint
-- A setting is never changed or removed: a quote made under it cites it
-- (docs/03 §3).
CREATE TRIGGER "fee_setting_append_only" BEFORE UPDATE OR DELETE ON "fee_setting"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "fee_setting_not_emptied" BEFORE TRUNCATE ON "fee_setting"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
