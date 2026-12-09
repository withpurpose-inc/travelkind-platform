-- A published placement can be taken up again to be changed, while what was
-- published stays as the public reads it: its status is then that of the
-- revision, and it still has the submission that was published.
ALTER TABLE "placement" DROP CONSTRAINT "placement_submitted_unless_draft";--> statement-breakpoint
ALTER TABLE "placement" DROP CONSTRAINT "placement_published_with_address";--> statement-breakpoint
ALTER TABLE "placement" ADD CONSTRAINT "placement_submitted_unless_draft" CHECK (("placement"."status" = 'draft') = ("placement"."current_submission_id" IS NULL)
        OR ("placement"."status" = 'draft' AND "placement"."published_submission_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "placement" ADD CONSTRAINT "placement_published_with_address" CHECK (("placement"."status" NOT IN ('published', 'archived') OR "placement"."published_submission_id" IS NOT NULL)
        AND ("placement"."published_submission_id" IS NULL) = ("placement"."slug" IS NULL));