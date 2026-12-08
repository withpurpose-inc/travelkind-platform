-- A submission is the record of what a Host sent for review (docs/03 §2): it is
-- never removed, and what was submitted never changes. What an Admin said and
-- decided is written on it afterwards.
CREATE TRIGGER "placement_submission_rows_kept" BEFORE DELETE ON "placement_submission"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "placement_submission_not_emptied" BEFORE TRUNCATE ON "placement_submission"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE FUNCTION "refuse_resubmission"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'what was submitted never changes';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "placement_submission_answers_kept" BEFORE UPDATE ON "placement_submission"
  FOR EACH ROW
  WHEN (
    (OLD."id", OLD."placement_id", OLD."submitted_by", OLD."submitted_at",
     OLD."answers", OLD."field_set_version")
      IS DISTINCT FROM
    (NEW."id", NEW."placement_id", NEW."submitted_by", NEW."submitted_at",
     NEW."answers", NEW."field_set_version")
  )
  EXECUTE FUNCTION "refuse_resubmission"();
