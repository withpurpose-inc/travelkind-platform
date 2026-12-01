-- A Host's agreement is a signature (docs/03 §1): rows are added, and never
-- changed or removed. The function is the one that guards audit_event.
CREATE TRIGGER "host_agreement_rows_kept" BEFORE UPDATE OR DELETE ON "host_agreement"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "host_agreement_not_emptied" BEFORE TRUNCATE ON "host_agreement"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
-- What was agreed to must stay as it was read: the words of a conditions version
-- never change. Which version is current does.
CREATE FUNCTION "refuse_rewording"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'the words of a conditions version never change';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "conditions_version_words_kept" BEFORE UPDATE ON "conditions_version"
  FOR EACH ROW
  WHEN (
    (OLD."id", OLD."label", OLD."body_markdown", OLD."published_at")
      IS DISTINCT FROM (NEW."id", NEW."label", NEW."body_markdown", NEW."published_at")
  )
  EXECUTE FUNCTION "refuse_rewording"();
