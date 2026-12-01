-- content_history is history (docs/03 §4): rows are added, and never changed or
-- removed. The function is the one that guards audit_event.
CREATE TRIGGER "content_history_rows_kept" BEFORE UPDATE OR DELETE ON "content_history"
  FOR EACH ROW EXECUTE FUNCTION "refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "content_history_not_emptied" BEFORE TRUNCATE ON "content_history"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_change"();
