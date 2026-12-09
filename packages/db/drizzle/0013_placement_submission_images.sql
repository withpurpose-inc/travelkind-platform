ALTER TABLE "placement_submission" ADD COLUMN "media_snapshot" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- What was submitted includes the images it was sent with: they never change either.
DROP TRIGGER "placement_submission_answers_kept" ON "placement_submission";
--> statement-breakpoint
CREATE TRIGGER "placement_submission_answers_kept" BEFORE UPDATE ON "placement_submission"
  FOR EACH ROW
  WHEN (
    (OLD."id", OLD."placement_id", OLD."submitted_by", OLD."submitted_at",
     OLD."answers", OLD."field_set_version", OLD."media_snapshot")
      IS DISTINCT FROM
    (NEW."id", NEW."placement_id", NEW."submitted_by", NEW."submitted_at",
     NEW."answers", NEW."field_set_version", NEW."media_snapshot")
  )
  EXECUTE FUNCTION "refuse_resubmission"();
