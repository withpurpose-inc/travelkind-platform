CREATE TABLE "fee_quote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"fee_setting_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fee_quote_once_per_application" UNIQUE("application_id"),
	CONSTRAINT "fee_quote_amount_allowed" CHECK ("fee_quote"."amount_minor" > 0 AND "fee_quote"."amount_minor" <= 10000000),
	CONSTRAINT "fee_quote_currency_known" CHECK ("fee_quote"."currency" in ('USD', 'GBP', 'EUR'))
);
--> statement-breakpoint
ALTER TABLE "fee_quote" ADD CONSTRAINT "fee_quote_application_id_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."application"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_quote" ADD CONSTRAINT "fee_quote_fee_setting_id_fee_setting_id_fk" FOREIGN KEY ("fee_setting_id") REFERENCES "public"."fee_setting"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- A quote is never changed or removed: it is what the Volunteer agreed to pay.
CREATE TRIGGER "fee_quote_append_only" BEFORE UPDATE OR DELETE ON "fee_quote"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "fee_quote_not_emptied" BEFORE TRUNCATE ON "fee_quote"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
